//! Which declarations apply to an element, in the order they win.

use std::borrow::Cow;
use std::cmp::Ordering;

use serde_json::Value;

use crate::cascade::index::Candidate;
use crate::cascade::{BoxSize, ContainerRef, Input};
use crate::selectors::parts::Part;
use crate::selectors::{matches_selector, ComplexSelector};
use crate::stylesheet::{parse_declarations, ContainerQuery, Declaration, Rule, ScopeBounds};

const INLINE_SPECIFICITY: u64 = u64::MAX;
const UNLAYERED: usize = usize::MAX;
const STYLE_ATTRIBUTE: &str = "style";
const ID_ATTRIBUTE: &str = "id";

/// Where a declaration was written, for the problem that names it.
#[derive(Debug, Clone, Copy)]
pub(crate) enum Source<'a> {
    Rule { file: &'a str, selector: &'a str },
    Inline(&'a str),
}

impl Source<'_> {
    pub(crate) fn written(self) -> String {
        match self {
            Self::Rule { file, selector } => format!("{file}: {selector}"),
            Self::Inline(text) => format!("style=\"{text}\""),
        }
    }
}

impl Match<'_> {
    fn is_inline(&self) -> bool {
        matches!(self.source, Source::Inline(_))
    }

    /// Whether both are in one cascade layer; the `style` attribute is a layer of its own.
    pub(crate) fn is_of_layer(&self, other: &Self) -> bool {
        self.is_inline() == other.is_inline() && self.layer == other.layer
    }

    /// Whether both are of one rule; the `style` attribute is a rule of its own.
    pub(crate) fn is_of_rule(&self, other: &Self) -> bool {
        self.is_inline() == other.is_inline() && (self.is_inline() || self.order == other.order)
    }
}

pub(crate) struct Match<'a> {
    pub(crate) declaration: Cow<'a, Declaration>,
    specificity: u64,
    order: usize,
    pub(crate) source: Source<'a>,
    layer: usize,
    pub(crate) part: Option<Part>,
    pub(crate) is_broad: bool,
    /// From a `@starting-style` rule.
    pub(crate) is_starting: bool,
}

fn is_container_matching(
    query: &ContainerQuery,
    containers: &[ContainerRef],
    input: &Input<'_>,
    unanswered: &mut Vec<&'static str>,
) -> bool {
    let found = containers.iter().find(|candidate| {
        query
            .name
            .as_ref()
            .is_none_or(|name| candidate.names.contains(name))
    });
    let Some(container) = found else {
        return false;
    };

    let Some(&BoxSize { width, height }) = input.sizes.get(&container.id) else {
        return false;
    };

    let mut environment = input.environment.clone();
    environment.width = width;
    environment.height = if container.is_inline_only {
        f64::NAN
    } else {
        height
    };
    query.test.matches(&environment, unanswered)
}

fn is_matched_by_any(selectors: &[ComplexSelector], input: &Input<'_>, id: u32) -> bool {
    selectors
        .iter()
        .any(|selector| matches_selector(selector, input.tree, id))
}

fn is_in_scope(scope: &ScopeBounds, input: &Input<'_>) -> bool {
    let mut current = Some(input.id);
    while let Some(id) = current {
        if is_matched_by_any(&scope.limits, input, id) {
            return false;
        }

        if is_matched_by_any(&scope.roots, input, id) {
            return true;
        }

        current = input.tree.parent(id);
    }

    false
}

fn is_active(
    rule: &Rule,
    containers: &[ContainerRef],
    input: &Input<'_>,
    unanswered: &mut Vec<&'static str>,
) -> bool {
    let is_media = rule
        .media
        .iter()
        .all(|query| query.matches(input.environment, unanswered));
    is_media
        && rule
            .containers
            .iter()
            .all(|query| is_container_matching(query, containers, input, unanswered))
        && rule
            .scope
            .as_ref()
            .is_none_or(|scope| is_in_scope(scope, input))
}

// The rule's matches: one set per part its matching selectors name, in the order they name them.
fn matches_of<'a>(
    file: &'a str,
    rule: &'a Rule,
    selected: &[&ComplexSelector],
    (order, layer): (usize, usize),
    out: &mut Vec<Match<'a>>,
) {
    let mut parts: Vec<Option<Part>> = Vec::new();
    for selector in selected {
        if !parts.contains(&selector.pseudo_element) {
            parts.push(selector.pseudo_element);
        }
    }

    for part in parts {
        let subject = || {
            selected
                .iter()
                .filter(move |selector| selector.pseudo_element == part)
        };
        let specificity = subject()
            .map(|selector| selector.specificity)
            .max()
            .unwrap_or(0);
        let is_broad = subject().all(|selector| selector.is_broad());
        out.extend(rule.declarations.iter().map(|declaration| Match {
            declaration: Cow::Borrowed(declaration),
            specificity,
            order,
            source: Source::Rule {
                file,
                selector: &rule.selector_text,
            },
            layer,
            part,
            is_broad,
            is_starting: rule.is_starting,
        }));
    }
}

fn by_precedence(left: &Match<'_>, right: &Match<'_>) -> Ordering {
    let is_important = left.declaration.is_important;
    let layers = if is_important {
        right.layer.cmp(&left.layer)
    } else {
        left.layer.cmp(&right.layer)
    };
    // What is written on the element itself wins whatever the layers and the selectors say.
    is_important
        .cmp(&right.declaration.is_important)
        .then(left.is_inline().cmp(&right.is_inline()))
        .then(layers)
        .then(left.specificity.cmp(&right.specificity))
        .then(left.order.cmp(&right.order))
}

/// A run of bare text: it inherits its parent's style, and as in CSS no selector matches it.
const TEXT_TAG: &str = "#text";

/// Whether the rules inside `@starting-style` apply.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Phase {
    /// The element's style.
    Shown,
    /// What it moves from when it first shows.
    Starting,
}

/// Every declaration that applies, the sheets' and the `style` attribute's, weakest first.
pub(crate) fn collect<'a>(
    input: &Input<'a>,
    phase: Phase,
    containers: &[ContainerRef],
    unanswered: &mut Vec<&'static str>,
) -> Vec<Match<'a>> {
    let mut matches = Vec::new();
    let styled = input
        .tree
        .node(input.id)
        .filter(|node| &*node.tag != TEXT_TAG);
    let candidates = styled.into_iter().flat_map(|node| {
        let id = node.attributes.get(ID_ATTRIBUTE).and_then(Value::as_str);
        input.rules.candidates(&node.tag, id, &node.classes)
    });
    for Candidate { order, file, rule } in candidates {
        let is_out_of_phase = rule.is_starting && phase == Phase::Shown;
        let is_rule_containers_input =
            is_out_of_phase || !is_active(rule, containers, input, unanswered);
        if is_rule_containers_input {
            continue;
        }

        let selected: Vec<&ComplexSelector> = rule
            .selectors
            .iter()
            .filter(|selector| matches_selector(selector, input.tree, input.id))
            .collect();
        let layer = rule
            .layer
            .as_ref()
            .map_or(UNLAYERED, |name| input.rules.layer_rank(name));
        matches_of(file, rule, &selected, (order, layer), &mut matches);
    }

    if let Some(text) = input.tree.text_attribute(input.id, STYLE_ATTRIBUTE) {
        let inline = parse_declarations(text).into_iter().enumerate();
        matches.extend(inline.map(|(i_declaration, declaration)| Match {
            declaration: Cow::Owned(declaration),
            specificity: INLINE_SPECIFICITY,
            order: i_declaration,
            source: Source::Inline(text),
            layer: UNLAYERED,
            part: None,
            is_broad: false,
            is_starting: false,
        }));
    }

    // Stable, as JavaScript's sort is.
    matches.sort_by(by_precedence);
    matches
}
