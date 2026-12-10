//! Reading a written descriptor back: the elements inside a stretch of it, with their offsets, so a
//! part can be cut out exactly as it was written.

use std::sync::LazyLock;

use indexmap::IndexMap;
use regex::{Captures, Regex};

/// A pattern of this module's own, compiled on first use. Every one is a constant the tests run, so
/// none is ever `None`.
pub(super) type Pattern = LazyLock<Option<Regex>>;

/// Every match of a pattern.
pub(super) fn matches<'text>(
    pattern: &'static Pattern,
    text: &'text str,
) -> impl Iterator<Item = Captures<'text>> {
    pattern
        .as_ref()
        .into_iter()
        .flat_map(move |regex| regex.captures_iter(text))
}

/// The text of a capture group, empty when it took no part.
pub(super) fn group<'text>(captures: &Captures<'text>, index: usize) -> &'text str {
    captures.get(index).map_or("", |found| found.as_str())
}

// `element` escapes every `<` of text and attribute values, so each raw `<` opens a tag.
static TAG: Pattern = LazyLock::new(|| {
    Regex::new(r#"<(/?)([A-Za-z_][0-9A-Za-z_.:-]*)((?:[^>"]|"[^"]*")*?)(/?)>"#).ok()
});

/// The capture groups of `TAG`.
const CLOSING_GROUP: usize = 1;
const NAME_GROUP: usize = 2;
const ATTRIBUTES_GROUP: usize = 3;
const SELF_CLOSING_GROUP: usize = 4;

static ATTRIBUTE: Pattern = LazyLock::new(|| Regex::new(r#"([0-9A-Za-z_.:-]+)="([^"]*)""#).ok());

/// The attributes written in an opening tag, by name.
pub(super) type Attributes<'text> = IndexMap<&'text str, &'text str>;

/// The attributes written in `text`.
pub(super) fn attributes_of(text: &str) -> Attributes<'_> {
    matches(&ATTRIBUTE, text)
        .map(|found| (group(&found, 1), group(&found, 2)))
        .collect()
}

/// One element of a descriptor's text.
#[derive(Debug)]
pub(super) struct Span<'text> {
    pub(super) name: &'text str,
    pub(super) attributes: Attributes<'text>,
    /// Offsets of the whole element, and of its body between the open and close tags.
    pub(super) start: usize,
    pub(super) end: usize,
    pub(super) body_start: usize,
    pub(super) body_end: usize,
}

impl Span<'_> {
    /// The element as `text` writes it.
    pub(super) fn xml<'text>(&self, text: &'text str) -> &'text str {
        text.get(self.start..self.end).unwrap_or_default()
    }
}

/// An open tag whose close has not been reached.
struct Open<'text> {
    name: &'text str,
    attributes: &'text str,
    start: usize,
    body_start: usize,
}

/// The elements directly inside `text` between `from` and `to`.
pub(super) fn children_of(text: &str, from: usize, to: usize) -> Vec<Span<'_>> {
    let mut children = Vec::new();
    let mut depth = 0_i32;
    let mut open: Option<Open<'_>> = None;
    for found in matches(&TAG, text.get(from..to).unwrap_or_default()) {
        let Some(whole) = found.get(0) else { continue };
        let (closing, name, attributes) = (
            group(&found, CLOSING_GROUP),
            group(&found, NAME_GROUP),
            group(&found, ATTRIBUTES_GROUP),
        );
        let is_self_closing = !group(&found, SELF_CLOSING_GROUP).is_empty();
        let start = from + whole.start();
        let end = from + whole.end();
        let is_top_level = depth == 0;
        if is_self_closing {
            if is_top_level {
                children.push(Span {
                    name,
                    attributes: attributes_of(attributes),
                    start,
                    end,
                    body_start: end,
                    body_end: end,
                });
            }
            continue;
        }

        if closing.is_empty() {
            if is_top_level {
                open = Some(Open {
                    name,
                    attributes,
                    start,
                    body_start: end,
                });
            }
            depth += 1;
            continue;
        }

        depth -= 1;
        let is_nested = depth != 0;
        if is_nested {
            continue;
        }
        if let Some(open) = &open {
            children.push(Span {
                name: open.name,
                attributes: attributes_of(open.attributes),
                start: open.start,
                end,
                body_start: open.body_start,
                body_end: start,
            });
        }
    }
    children
}

/// The first element of `text`.
pub(super) fn root_of(text: &str) -> Option<Span<'_>> {
    children_of(text, 0, text.len()).into_iter().next()
}

/// The stretch widened to the whole lines it sits on, so cutting it leaves no blank line behind.
pub(super) fn lines_of(text: &str, start: usize, end: usize) -> &str {
    let line_start = text
        .get(..start)
        .and_then(|before| before.rfind('\n'))
        .map_or(0, |newline| newline + 1);
    let line_end = text
        .get(end..)
        .and_then(|after| after.find('\n'))
        .map_or(text.len(), |newline| end + newline + 1);
    text.get(line_start..line_end).unwrap_or_default()
}
