//! Grids: the tracks of each axis, the lines a child sits on, the named areas and the shorthands
//! over them.

mod areas;
mod lines;
mod shorthands;
mod tracks;

use crate::values::evaluate::close_paren_of;
use crate::values::translate::AUTO;

pub(crate) use areas::grid_template_areas;
pub(crate) use lines::grid_area;
pub(crate) use lines::grid_line;
pub(crate) use lines::grid_lines;
pub(crate) use shorthands::fit_tolerance;
pub(crate) use shorthands::grid;
pub(crate) use shorthands::grid_auto_flow;
pub(crate) use shorthands::grid_template;
pub(crate) use tracks::grid_auto_tracks;
pub(crate) use tracks::grid_tracks;

const NONE: &str = "none";
const SPAN: &str = "span";
/// What no line or area may be called.
const RESERVED: [&str; 8] = [
    AUTO,
    SPAN,
    "initial",
    "inherit",
    "unset",
    "revert",
    "revert-layer",
    "default",
];

fn is_name(text: &str) -> bool {
    let is_start =
        |character: char| character.is_alphabetic() || !character.is_ascii() || character == '_';
    let unsigned = text.strip_prefix('-').unwrap_or(text);
    let is_started = text.starts_with("--") || unsigned.chars().next().is_some_and(is_start);
    let is_spelled = text.chars().all(|character| {
        character.is_alphanumeric() || matches!(character, '-' | '_') || !character.is_ascii()
    });
    is_started && is_spelled && !RESERVED.contains(&text.to_lowercase().as_str())
}

/// Splits at the slashes outside parentheses, brackets and quotes.
pub(super) fn split_slashes(text: &str) -> Vec<&str> {
    let mut parts = Vec::new();
    let mut depth = 0_i32;
    let mut quote = None;
    let mut start = 0;
    for (i_byte, byte) in text.bytes().enumerate() {
        if let Some(open) = quote {
            quote = (open != byte).then_some(open);
            continue;
        }

        match byte {
            b'"' | b'\'' => quote = Some(byte),
            b'(' | b'[' => depth += 1,
            b')' | b']' => depth -= 1,
            b'/' if depth == 0 => {
                parts.push(text.get(start..i_byte).unwrap_or_default().trim());
                start = i_byte + 1;
            }
            _ => {}
        }
    }

    parts.push(text.get(start..).unwrap_or_default().trim());
    parts
}

/// The inside of `name(...)`, when the text is that one call.
pub(super) fn call_of<'text>(text: &'text str, name: &str) -> Option<&'text str> {
    let open = name.len();
    let is_call = text
        .get(..open)
        .is_some_and(|start| start.eq_ignore_ascii_case(name))
        && text.get(open..)?.starts_with('(')
        && close_paren_of(text, open) + 1 == text.len();
    is_call
        .then(|| text.get(open + 1..text.len() - 1))
        .flatten()
}
