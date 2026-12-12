//! Whether an element of the tree is one a selector picks, matched from the right as a browser does.

use serde_json::Value;

use crate::javascript::{js_string, split_runs};
use crate::model::tree::{Node, Tree};
use crate::selectors::parts::HostState;
use crate::selectors::selector::{
    AttributeTest, Combinator, ComplexSelector, Compound, Nth, SimplePseudo, TEXT_ATTRIBUTE,
};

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
    fn lookup(tree: &'a Tree, id: u32) -> Option<Self> {
        tree.node(id).map(|node| Self { tree, id, node })
    }

    fn parent(self) -> Option<Self> {
        self.node
            .parent
            .and_then(|parent| Self::lookup(self.tree, parent))
    }

    // The elements under the same parent, in order; none for an element without a parent.
    fn siblings(self) -> impl Iterator<Item = Self> + Clone + 'a {
        let tree = self.tree;
        let children = self
            .node
            .parent
            .map_or(&[][..], |parent| tree.children(parent));
        children
            .iter()
            .filter_map(move |child| Self::lookup(tree, *child))
    }

    // The elements before it under the same parent, the nearest first.
    fn previous_siblings(self) -> impl Iterator<Item = Self> + 'a {
        let before: Vec<Self> = self
            .siblings()
            .take_while(|sibling| sibling.id != self.id)
            .collect();
        before.into_iter().rev()
    }

    fn has_focus_inside(self) -> bool {
        let mut pending = vec![self.id];
        while let Some(current) = pending.pop() {
            let Some(node) = self.tree.node(current) else {
                continue;
            };

            if node.states.has(HostState::Focus) {
                return true;
            }

            pending.extend_from_slice(&node.children);
        }

        false
    }
}

// The 1-based position among the siblings `nth` counts, from the start or the end.
fn position_of(subject: Subject<'_>, is_of_type: bool, is_from_end: bool) -> Option<i64> {
    let counted: Vec<u32> = subject
        .siblings()
        .filter(|sibling| !is_of_type || sibling.node.tag == subject.node.tag)
        .map(|sibling| sibling.id)
        .collect();
    let index = counted.iter().position(|id| *id == subject.id)?;
    let from = if is_from_end {
        counted.len().checked_sub(index)?
    } else {
        index + 1
    };
    i64::try_from(from).ok()
}

fn matches_nth(nth: Nth, subject: Subject<'_>) -> bool {
    position_of(subject, nth.is_of_type, nth.is_from_end)
        .is_some_and(|position| nth.includes(position))
}

fn is_at(subject: Subject<'_>, is_of_type: bool, is_from_end: bool) -> bool {
    subject.node.parent.is_some() && position_of(subject, is_of_type, is_from_end) == Some(1)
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
    selected.is_some() && selected == position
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

fn is_empty(subject: Subject<'_>) -> bool {
    let has_child = subject
        .node
        .children
        .iter()
        .any(|child| subject.tree.contains(*child));
    let has_text = attribute_of(subject, TEXT_ATTRIBUTE).is_some_and(|text| !text.is_empty());
    !has_child && !has_text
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
        // An IDE shows the focus however it came, so `:focus-visible` is the focus.
        SimplePseudo::Focus | SimplePseudo::FocusVisible => node.states.has(HostState::Focus),
        SimplePseudo::Checked => is_flag(node, "isSelected", true) || is_selected_tab(subject),
        SimplePseudo::Indeterminate => is_flag(node, "isIndeterminate", true),
        SimplePseudo::FocusWithin => subject.has_focus_inside(),
        SimplePseudo::FirstChild => is_at(subject, false, false),
        SimplePseudo::LastChild => is_at(subject, false, true),
        SimplePseudo::OnlyChild => is_at(subject, false, false) && is_at(subject, false, true),
        SimplePseudo::FirstOfType => is_at(subject, true, false),
        SimplePseudo::LastOfType => is_at(subject, true, true),
        SimplePseudo::OnlyOfType => is_at(subject, true, false) && is_at(subject, true, true),
        SimplePseudo::Empty => is_empty(subject),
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
        && compound.nths.iter().all(|nth| matches_nth(*nth, subject))
}

// Whether an element a `:has()` selector can reach from the element matches it: one below it, or
// for `+` and `~` one after it and those below that.
fn has_relative_matching(selector: &ComplexSelector, anchor: Anchor, tree: &Tree) -> bool {
    let mut pending: Vec<u32> = if anchor.relation.is_sibling() {
        let Some(subject) = Subject::lookup(tree, anchor.element) else {
            return false;
        };
        subject
            .siblings()
            .skip_while(|sibling| sibling.id != anchor.element)
            .skip(1)
            .map(|sibling| sibling.id)
            .collect()
    } else {
        tree.children(anchor.element).to_vec()
    };
    while let Some(current) = pending.pop() {
        let Some(subject) = Subject::lookup(tree, current) else {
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
    match anchor.relation {
        Combinator::Child => return subject.node.parent == Some(anchor.element),
        Combinator::NextSibling => {
            return subject
                .previous_siblings()
                .next()
                .is_some_and(|sibling| sibling.id == anchor.element);
        }
        Combinator::SubsequentSibling => {
            return subject
                .previous_siblings()
                .any(|sibling| sibling.id == anchor.element);
        }
        Combinator::Descendant => {}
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
                has_relative_matching(selector, anchor, subject.tree)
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

    let combinator = selector.combinators.get(previous).copied();
    match combinator {
        Some(Combinator::NextSibling) => {
            return subject
                .previous_siblings()
                .next()
                .is_some_and(|sibling| matches_from(selector, Some(previous), sibling, anchor));
        }
        Some(Combinator::SubsequentSibling) => {
            return subject
                .previous_siblings()
                .any(|sibling| matches_from(selector, Some(previous), sibling, anchor));
        }
        _ => {}
    }

    let is_child = combinator == Some(Combinator::Child);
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
    Subject::lookup(tree, id).is_some_and(|subject| {
        matches_from(
            selector,
            selector.compounds.len().checked_sub(1),
            subject,
            None,
        )
    })
}
