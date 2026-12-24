//! What kind of box an element is, and whether it shows.

use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::translate::{keyword, single};
use crate::values::value::split_value;
use crate::values::Translation;

const BLOCK: &str = "block";
const INLINE: &str = "inline";
const FLOW: &str = "flow";
const LIST_ITEM: &str = "list-item";
const LEGACY_PREFIX: &str = "inline-";

/// What a box makes of its children, by the word that asks for it.
const INNER: &[(&str, &str)] = &[
    (FLOW, BLOCK),
    ("flow-root", BLOCK),
    ("flex", "flex"),
    ("grid", "grid"),
    ("grid-lanes", "grid-lanes"),
    ("table", "table"),
];

/// Boxes with one word for all they are.
const WHOLE: &[&str] = &[
    "none",
    "contents",
    "table-row-group",
    "table-header-group",
    "table-footer-group",
    "table-row",
    "table-cell",
    "table-column",
    "table-column-group",
    "table-caption",
];

/// The kinds of box an IDE has nothing to draw with, and why.
pub(crate) const IMPOSSIBLE_DISPLAYS: [(&str, &str); 7] = [
    ("ruby", NO_RUBY),
    ("ruby-base", NO_RUBY),
    ("ruby-text", NO_RUBY),
    ("ruby-base-container", NO_RUBY),
    ("ruby-text-container", NO_RUBY),
    (
        "math",
        "Swing has no layout for formulas: draw the formula in a web view, or as a picture",
    ),
    ("run-in", "no browser lays it out: use inline-block"),
];

const NO_RUBY: &str =
    "Swing cannot set small text above the letters it belongs to: put a label over another in a column";

const VISIBILITIES: &[&str] = &["visible", "hidden", "collapse"];

struct Kind {
    inner: &'static str,
    is_inline: bool,
}

fn inner_of(word: &str) -> Option<&'static str> {
    INNER
        .iter()
        .find(|(written, _)| *written == word)
        .map(|(_, sent)| *sent)
}

fn kind_of(words: &[&str]) -> Option<Kind> {
    let is_inline = words.contains(&INLINE);
    let inside: Vec<&str> = words
        .iter()
        .copied()
        .filter(|word| !matches!(*word, BLOCK | INLINE))
        .collect();
    let is_paired = words.len() - inside.len() <= 1;
    if !is_paired {
        return None;
    }

    // A marker stands beside any box that only flows
    let is_item = inside.contains(&LIST_ITEM);
    let flows: Vec<&str> = inside
        .iter()
        .copied()
        .filter(|word| *word != LIST_ITEM)
        .collect();
    let inner = match flows.as_slice() {
        [] | [FLOW | "flow-root"] if is_item => LIST_ITEM,
        [] => BLOCK,
        [only] if !is_item => inner_of(only)?,
        _ => return None,
    };
    Some(Kind { inner, is_inline })
}

fn legacy(word: &str) -> Option<Kind> {
    let rest = word.strip_prefix(LEGACY_PREFIX)?;
    let is_block = rest == BLOCK;
    let inner = if is_block {
        BLOCK
    } else {
        inner_of(rest).filter(|_| !rest.starts_with(FLOW))?
    };
    Some(Kind {
        inner,
        is_inline: true,
    })
}

/// `display`: one word, or an outer and an inner one.
pub(crate) fn display(value: &str) -> Translation {
    let words = split_value(&value.to_lowercase());
    let words: Vec<&str> = words.iter().map(String::as_str).collect();
    let refused = words
        .iter()
        .find_map(|word| IMPOSSIBLE_DISPLAYS.iter().find(|(name, _)| name == word));
    if let Some((_, reason)) = refused {
        return Err(format!("\"{value}\" cannot work here: {reason}"));
    }

    let kind = match words.as_slice() {
        [only] if WHOLE.contains(only) => {
            WHOLE.iter().find(|word| *word == only).map(|inner| Kind {
                inner,
                is_inline: false,
            })
        }
        [only] => legacy(only).or_else(|| kind_of(&words)),
        [] => None,
        _ => kind_of(&words),
    };
    let Some(Kind { inner, is_inline }) = kind else {
        return Err(format!(
            "\"{value}\" is not supported (supported: block, inline, inline-block, flex, inline-flex, grid, inline-grid, flow-root, contents, list-item, table and its parts, none)"
        ));
    };
    let sent = if is_inline {
        format!("{LEGACY_PREFIX}{inner}")
    } else {
        inner.to_owned()
    };
    single(wire::DISPLAY, WireValue::Text(sent))
}

/// `visibility`: a hidden element keeps its room.
pub(crate) fn visibility(value: &str) -> Translation {
    keyword(VISIBILITIES, wire::VISIBILITY, value)
}
