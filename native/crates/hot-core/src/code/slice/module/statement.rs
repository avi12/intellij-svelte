//! A top level statement of a module, and the text of it that counts.

use std::collections::BTreeSet;

use oxc::span::Span;

use crate::code::slice::module::Depth;

/// A top level statement: its text, the bodies in it that do not run at load, and what it names.
#[derive(Debug)]
pub(super) struct TopLevel {
    pub(super) position: u32,
    pub(super) text: String,
    pub(super) bodies: Vec<Span>,
    pub(super) loaded: BTreeSet<(String, Depth)>,
    pub(super) all: BTreeSet<String>,
}

impl TopLevel {
    /// The statement's text, without the bodies that do not run at load.
    pub(super) fn sliced_text(&self, depth: Depth) -> String {
        let is_called = depth == Depth::Called;
        if is_called {
            return self.text.clone();
        }
        let mut kept = String::with_capacity(self.text.len());
        let mut from = 0;
        for body in &self.bodies {
            let start = offset(body.start, self.position);
            kept.push_str(self.text.get(from..start).unwrap_or_default());
            from = offset(body.end, self.position);
        }
        kept.push_str(self.text.get(from..).unwrap_or_default());
        kept
    }
}

/// A position in the module as one in the statement that starts at `start`.
fn offset(position: u32, start: u32) -> usize {
    usize::try_from(position.saturating_sub(start)).unwrap_or_default()
}

pub(super) fn span_text(code: &str, span: Span) -> &str {
    code.get(offset(span.start, 0)..offset(span.end, 0))
        .unwrap_or_default()
}
