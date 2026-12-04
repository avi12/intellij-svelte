//! Whether an element of the tree is one a selector picks, matched from the right as a browser does.

use serde_json::Value;

use crate::js::{js_string, split_runs};
use crate::selectors::parts::HostState;
use crate::selectors::selector::{
    AttributeTest, Combinator, ComplexSelector, Compound, SimplePseudo,
};
use crate::tree::{Node, Tree};

const TABS: &str = "tabs";
const TAB: &str = "tab";
const ARIA_SELECTED: &str = "aria-selected";

/// Where a `:has()` selector is anchored: its leftmost compound must be a child, or a descendant, of
/// the element.
#[derive(Debug, Clone, Copy)]
struct Anchor {
    element: u32,
    relation: Combinator,
}

#[derive(Clone, Copy)]
struct Subject<'a> {
    tree: &'a Tree,
    id: u32,
    node: &'a Node,
}

impl<'a> Subject<'a> {
    fn of(tree: &'a Tree, id: u32) -> Option<Self> {
        tree.node(id).map(|node| Self { tree, id, node })
    }

    fn parent(self) -> Option<Self> {
        self.node
            .parent
            .and_then(|parent| Self::of(self.tree, parent))
    }
}

// A tab is selected when its tabs parent says its index is.
fn is_selected_tab(subject: Subject<'_>) -> bool {
    let Some(parent) = subject.parent() else {
        return false;
    };

    let is_tab_of_tabs = &*subject.node.tag == TAB && &*parent.node.tag == TABS;
    if !is_tab_of_tabs {
        return false;
    }

    let elements = parent
        .node
        .children
        .iter()
        .filter(|child| subject.tree.contains(**child));
    let Some(index) = elements.clone().position(|child| *child == subject.id) else {
        return false;
    };

    let selected = parent
        .node
        .attributes
        .get("selectedIndex")
        .and_then(Value::as_f64);
    let position = u32::try_from(index).map(f64::from).ok();
    let is_selected = selected.is_some() && selected == position;
    is_selected
}

fn attribute_of(subject: Subject<'_>, name: &str) -> Option<String> {
    let is_tab_selection = name == ARIA_SELECTED && &*subject.node.tag == TAB;
    if is_tab_selection {
        return Some(is_selected_tab(subject).to_string());
    }

    subject.node.attributes.get(name).and_then(js_string)
}

fn matches_attribute(test: &AttributeTest, subject: Subject<'_>) -> bool {
    let Some(actual) = attribute_of(subject, &test.name) else {
        return false;
    };

    let expected = test.expected.as_str();
    let is_filled = !expected.is_empty();
    match test.operator.as_deref() {
        None => true,
        Some("=") => actual == expected,
        Some("~=") => split_runs(&actual, 's').contains(&expected),
        Some("|=") => actual == expected || actual.starts_with(&format!("{expected}-")),
        Some("^=") => is_filled && actual.starts_with(expected),
        Some("$=") => is_filled && actual.ends_with(expected),
        Some("*=") => is_filled && actual.contains(expected),
        Some(_) => false,
    }
}

fn is_flag(node: &Node, name: &str, is_wanted: bool) -> bool {
    node.attributes.get(name) == Some(&Value::Bool(is_wanted))
}

fn matches_pseudo(pseudo: SimplePseudo, subject: Subject<'_>) -> bool {
    let node = subject.node;
    let is_disabled = is_flag(node, "isEnabled", false);
    match pseudo {
        SimplePseudo::Root => node.parent.is_none(),
        SimplePseudo::Disabled => is_disabled,
        SimplePseudo::Enabled => !is_disabled,
        SimplePseudo::Hover => node.states.has(HostState::Hover),
        SimplePseudo::Active => node.states.has(HostState::Active),
        SimplePseudo::Focus => node.states.has(HostState::Focus),
        SimplePseudo::Checked => is_flag(node, "isSelected", true) || is_selected_tab(subject),
        SimplePseudo::Indeterminate => is_flag(node, "isIndeterminate", true),
    }
}

// Everything of a compound but its groups.
fn matches_simple(compound: &Compound, subject: Subject<'_>) -> bool {
    let node = subject.node;
    let is_tag = compound.tag.as_deref().is_none_or(|tag| tag == &*node.tag);
    let is_id = compound
        .id
        .as_deref()
        .is_none_or(|id| node.attributes.get("id").and_then(Value::as_str) == Some(id));
    is_tag
        && is_id
        && compound
            .classes
            .iter()
            .all(|name| node.classes.contains(name))
        && compound
            .attributes
            .iter()
            .all(|test| matches_attribute(test, subject))
        && compound
            .pseudos
            .iter()
            .all(|pseudo| matches_pseudo(*pseudo, subject))
}

// Whether a descendant of the element matches a `:has()` selector that hangs from it.
fn has_descendant_matching(selector: &ComplexSelector, anchor: Anchor, tree: &Tree) -> bool {
    let mut pending: Vec<u32> = tree.children(anchor.element).to_vec();
    while let Some(current) = pending.pop() {
        let Some(subject) = Subject::of(tree, current) else {
            continue;
        };

        if matches_from(
            selector,
            selector.compounds.len().checked_sub(1),
            subject,
            Some(anchor),
        ) {
            return true;
        }

        pending.extend_from_slice(&subject.node.children);
    }

    false
}

fn is_in_anchor(subject: Subject<'_>, anchor: Anchor) -> bool {
    let is_child = anchor.relation == Combinator::Child;
    if is_child {
        return subject.node.parent == Some(anchor.element);
    }

    let mut ancestor = subject.parent();
    while let Some(current) = ancestor {
        let is_anchor = current.id == anchor.element;
        if is_anchor {
            return true;
        }

        ancestor = current.parent();
    }

    false
}

fn matches_compound(compound: &Compound, subject: Subject<'_>) -> bool {
    if !matches_simple(compound, subject) {
        return false;
    }

    compound.groups.iter().all(|group| {
        let is_matching = group
            .selectors
            .iter()
            .enumerate()
            .any(|(i_selector, selector)| {
                let Some(relations) = &group.relations else {
                    return matches_from(
                        selector,
                        selector.compounds.len().checked_sub(1),
                        subject,
                        None,
                    );
                };

                let relation = relations
                    .get(i_selector)
                    .copied()
                    .unwrap_or(Combinator::Descendant);
                let anchor = Anchor {
                    element: subject.id,
                    relation,
                };
                has_descendant_matching(selector, anchor, subject.tree)
            });
        is_matching != group.is_negated
    })
}

fn matches_from(
    selector: &ComplexSelector,
    index: Option<usize>,
    subject: Subject<'_>,
    anchor: Option<Anchor>,
) -> bool {
    let Some(i_compound) = index else {
        return false;
    };

    let Some(compound) = selector.compounds.get(i_compound) else {
        return false;
    };

    if !matches_compound(compound, subject) {
        return false;
    }

    let Some(previous) = i_compound.checked_sub(1) else {
        return anchor.is_none_or(|anchor| is_in_anchor(subject, anchor));
    };

    let is_child = selector.combinators.get(previous) == Some(&Combinator::Child);
    let mut ancestor = subject.parent();
    while let Some(current) = ancestor {
        if matches_from(selector, Some(previous), current, anchor) {
            return true;
        }

        if is_child {
            return false;
        }

        ancestor = current.parent();
    }

    false
}

/// Whether the element with the id is one the selector picks.
pub fn matches_selector(selector: &ComplexSelector, tree: &Tree, id: u32) -> bool {
    Subject::of(tree, id).is_some_and(|subject| {
        matches_from(
            selector,
            selector.compounds.len().checked_sub(1),
            subject,
            None,
        )
    })
}
