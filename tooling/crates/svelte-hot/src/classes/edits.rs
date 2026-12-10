//! Edits of a source text by byte position, which leave every other byte where it was.

use std::collections::BTreeMap;
use std::ops::Bound;

use oxc::span::Span;

/// What is inserted at one position.
#[derive(Default)]
struct Insertion {
    /// Belongs to the text that ends here, in the order it was added.
    after_previous: String,
    /// Belongs to the text that starts here, the latest first.
    before_next: String,
}

/// A source and the edits made to it. A slice of it has the edits within, those that belong to
/// its first and last byte, and none of its neighbors'.
pub(super) struct Edits<'s> {
    source: &'s str,
    insertions: BTreeMap<usize, Insertion>,
    /// The replaced ranges, by their start: where each ends, and its new text.
    replacements: BTreeMap<usize, (usize, String)>,
}

/// A position of a span as an index into its source.
fn index(offset: u32) -> usize {
    usize::try_from(offset).unwrap_or(usize::MAX)
}

impl<'s> Edits<'s> {
    pub(super) fn new(source: &'s str) -> Self {
        Self {
            source,
            insertions: BTreeMap::new(),
            replacements: BTreeMap::new(),
        }
    }

    /// The text of a span before any edit.
    pub(super) fn original(&self, span: Span) -> &'s str {
        let range = index(span.start)..index(span.end);
        self.source.get(range).unwrap_or_default()
    }

    /// Replaces the text of a span.
    pub(super) fn replace(&mut self, span: Span, text: String) {
        self.replacements
            .insert(index(span.start), (index(span.end), text));
    }

    /// Adds text after what ends at `offset`.
    pub(super) fn append_left(&mut self, offset: u32, text: &str) {
        let insertion = self.insertions.entry(index(offset)).or_default();
        insertion.after_previous.push_str(text);
    }

    /// Adds text before what starts at `offset`, ahead of what was added there earlier.
    pub(super) fn prepend_right(&mut self, offset: u32, text: &str) {
        let insertion = self.insertions.entry(index(offset)).or_default();
        insertion.before_next.insert_str(0, text);
    }

    /// A span as it reads now.
    pub(super) fn slice(&self, span: Span) -> String {
        self.range(index(span.start), index(span.end))
    }

    /// The whole source as it reads now.
    pub(super) fn finish(&self) -> String {
        self.range(0, self.source.len())
    }

    fn range(&self, start: usize, end: usize) -> String {
        let mut text = String::new();
        let mut cursor = start;
        loop {
            let is_done = cursor >= end;
            if is_done {
                return text;
            }
            if let Some(insertion) = self.insertions.get(&cursor) {
                text.push_str(&insertion.before_next);
            }
            if let Some((replaced_to, replacement)) = self.replacements.get(&cursor) {
                text.push_str(replacement);
                cursor = *replaced_to;
            } else {
                let next = self.next_edit(cursor).map_or(end, |found| found.min(end));
                text.push_str(self.source.get(cursor..next).unwrap_or_default());
                cursor = next;
            }
            if let Some(insertion) = self.insertions.get(&cursor) {
                text.push_str(&insertion.after_previous);
            }
        }
    }

    /// The first position after `cursor` that something is edited at.
    fn next_edit(&self, cursor: usize) -> Option<usize> {
        let later = (Bound::Excluded(cursor), Bound::Unbounded);
        let insertion = self.insertions.range(later).next().map(|(start, _)| *start);
        let replacement = self
            .replacements
            .range(later)
            .next()
            .map(|(start, _)| *start);
        insertion.into_iter().chain(replacement).min()
    }
}
