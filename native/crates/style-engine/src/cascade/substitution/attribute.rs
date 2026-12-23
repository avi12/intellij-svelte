//! `attr(name type, fallback)`: an attribute of the element as a value.

use crate::cascade::substitution::{with_fallback, Substitution};
use crate::javascript::js_string;
use crate::javascript::number::{is_decimal, js_trim};
use crate::stylesheet::is_of_syntax;
use crate::syntax::{call_argument, words};

const RAW_STRING: &str = "raw-string";
const NUMBER: &str = "number";
const ANY_NAMESPACE: [&str; 2] = ["", "*"];

fn quoted(text: &str) -> String {
    let escaped = text.replace('\\', "\\\\").replace('"', "\\\"");
    format!("\"{}\"", escaped.replace('\n', "\\a "))
}

impl Substitution<'_> {
    fn attribute_text(&self, written: &str) -> Option<String> {
        let name = match written.split_once('|') {
            Some((namespace, name)) if ANY_NAMESPACE.contains(&namespace) => name,
            Some(_) => return None,
            None => written,
        };
        let node = self.tree.node(self.element)?;
        node.attributes.get(name).and_then(js_string)
    }

    // The attribute read as a type; `None` when its text is not one.
    fn typed(&self, text: &str, kind: &str, depth: usize) -> Option<String> {
        if let Some(syntax) = call_argument(kind, "type") {
            let written = self.owned(js_trim(text), depth)?;
            let value = self.worked_out(&written);
            return is_of_syntax(js_trim(syntax), &value).then_some(value);
        }

        let trimmed = js_trim(text);
        let is_number = is_decimal(trimmed.trim_start_matches(['-', '+']), true);
        let unit = if kind.eq_ignore_ascii_case(NUMBER) {
            ""
        } else {
            kind
        };
        is_number.then(|| format!("{trimmed}{unit}"))
    }

    pub(super) fn attribute(&self, inside: &str, depth: usize) -> Option<String> {
        let (first, fallback) = with_fallback(inside);
        let parts = words(first);
        let (name, kind) = match parts.as_slice() {
            [name] => (*name, None),
            [name, kind] => (*name, Some(*kind)),
            _ => return None,
        };
        let text = self.attribute_text(name);
        let kind = kind.filter(|kind| !kind.eq_ignore_ascii_case(RAW_STRING));
        let value = match (text, kind) {
            (Some(text), None) => Some(quoted(&text)),
            (Some(text), Some(kind)) => self.typed(&text, kind, depth),
            (None, _) => None,
        };
        let has_nothing_to_give = fallback.is_none() && kind.is_none();
        value.or_else(|| {
            if has_nothing_to_give {
                return Some(quoted(""));
            }

            self.owned(fallback?, depth)
        })
    }
}
