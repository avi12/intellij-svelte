//! The declarations of a block, and the text helpers the stylesheet reader shares.

use crate::javascript::number::{is_js_space, js_trim};

const IMPORTANT: &str = "important";
const CUSTOM_PREFIX: &str = "--";

/// One `property: value`; the property is lower case, a custom property keeps its `--name`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Declaration {
    /// `color`, `--gap`.
    pub property: String,
    /// The value as written, without `!important`.
    pub value: String,
    /// Whether it ends with `!important`.
    pub is_important: bool,
}

/// `text.slice(from, to)`: empty when the range is empty or does not fall on characters.
pub(crate) fn cut(text: &str, from: usize, to: usize) -> &str {
    let is_empty = from >= to;
    if is_empty {
        return "";
    }

    text.get(from..to.min(text.len())).unwrap_or("")
}

/// The first index of `needle` at or after `from`.
pub(crate) fn find_from(text: &str, needle: char, from: usize) -> Option<usize> {
    text.get(from..)?.find(needle).map(|found| found + from)
}

// `/!\s*important$/iu`: the value before the `!`, when the text ends with it.
fn without_important(raw: &str) -> Option<&str> {
    let start = raw.len().checked_sub(IMPORTANT.len())?;
    let is_important = raw.get(start..)?.eq_ignore_ascii_case(IMPORTANT);
    if !is_important {
        return None;
    }

    let before = raw.get(..start)?.trim_end_matches(is_js_space);
    before.strip_suffix('!')
}

// Splits at the semicolons outside quotes and parentheses: a `data:` URI holds one of its own.
fn declaration_texts(body: &str) -> Vec<&str> {
    let mut depth = 0_u32;
    let mut quote = None;
    body.split(|character| {
        if let Some(open) = quote {
            quote = (open != character).then_some(open);
            return false;
        }

        match character {
            '"' | '\'' => quote = Some(character),
            '(' => depth += 1,
            ')' => depth = depth.saturating_sub(1),
            ';' => return depth == 0,
            _ => {}
        }

        false
    })
    .collect()
}

/// Reads the declarations of a block's body, or of the `style` attribute's text, in order.
pub fn parse_declarations(body: &str) -> Vec<Declaration> {
    let mut declarations = Vec::new();
    for part in declaration_texts(body) {
        let Some(colon) = part.find(':') else {
            continue;
        };

        let property = js_trim(cut(part, 0, colon));
        let raw = js_trim(part.get(colon + 1..).unwrap_or(""));
        let stripped = without_important(raw);
        let value = js_trim(stripped.unwrap_or(raw));
        let is_written = !property.is_empty() && !value.is_empty();
        if !is_written {
            continue;
        }

        let is_custom = property.starts_with(CUSTOM_PREFIX);
        declarations.push(Declaration {
            property: if is_custom {
                property.to_owned()
            } else {
                property.to_lowercase()
            },
            value: value.to_owned(),
            is_important: stripped.is_some(),
        });
    }

    declarations
}

/// The text without its `/* comments */`.
pub(crate) fn without_comments(css: &str) -> String {
    let mut out = String::with_capacity(css.len());
    let mut rest = css;
    while let Some(open) = rest.find("/*") {
        let after = rest.get(open + 2..).unwrap_or("");
        let Some(close) = after.find("*/") else {
            break;
        };

        out.push_str(rest.get(..open).unwrap_or(""));
        rest = after.get(close + 2..).unwrap_or("");
    }

    out.push_str(rest);
    out
}
