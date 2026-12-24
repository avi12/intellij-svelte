//! Which way a text runs.

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::translate::text::words::{choice, keys, one_of, text, unsupported};
use crate::values::Translation;

const DIRECTIONS: &[&str] = &["ltr", "rtl"];
const BIDIS: &[&str] = &[
    "normal",
    "embed",
    "isolate",
    "bidi-override",
    "isolate-override",
    "plaintext",
];
const HORIZONTAL: &str = "horizontal-tb";
/// Every writing mode, with the names SVG first gave some of them, and what it is called now.
const WRITING_MODES: [(&str, &str); 11] = [
    (HORIZONTAL, HORIZONTAL),
    ("vertical-rl", "vertical-rl"),
    ("vertical-lr", "vertical-lr"),
    ("sideways-rl", "sideways-rl"),
    ("sideways-lr", "sideways-lr"),
    ("lr", HORIZONTAL),
    ("lr-tb", HORIZONTAL),
    ("rl", HORIZONTAL),
    ("rl-tb", HORIZONTAL),
    ("tb", "vertical-rl"),
    ("tb-rl", "vertical-rl"),
];
const ORIENTATIONS: &[&str] = &["mixed", "upright", "sideways"];
const COMBINES: &[&str] = &["none", "all"];
/// `glyph-orientation-vertical`, the first name of `text-orientation`, by its angles.
const GLYPH_ANGLES: [(&str, &str); 5] = [
    ("auto", "mixed"),
    ("0", "upright"),
    ("0deg", "upright"),
    ("90", "sideways"),
    ("90deg", "sideways"),
];

/// `direction`: which way the text and the children of a box run.
pub(crate) fn direction(value: &str) -> Translation {
    one_of(DIRECTIONS, wire::DIRECTION, value)
}

/// `unicode-bidi`: how much the order of letters of two directions is kept apart.
pub(crate) fn unicode_bidi(value: &str) -> Translation {
    choice(BIDIS, wire::UNICODE_BIDI, value)
}

/// `writing-mode`: whether the lines are rows or columns.
pub(crate) fn writing_mode(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let (_, mode) = WRITING_MODES
        .iter()
        .find(|(name, _)| *name == lower)
        .ok_or_else(|| unsupported(value, &WRITING_MODES.map(|(name, _)| name)))?;
    let is_horizontal = *mode == HORIZONTAL;
    let written = if is_horizontal {
        WireValue::Null
    } else {
        text(*mode)
    };
    Ok(keys([(wire::WRITING_MODE, written)]))
}

/// `text-orientation`: whether the letters of a column stand or lie.
pub(crate) fn text_orientation(value: &str) -> Translation {
    choice(ORIENTATIONS, wire::TEXT_ORIENTATION, value)
}

/// `glyph-orientation-vertical`.
pub(crate) fn glyph_orientation(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let (_, orientation) = GLYPH_ANGLES
        .iter()
        .find(|(angle, _)| *angle == lower)
        .ok_or_else(|| unsupported(value, &GLYPH_ANGLES.map(|(angle, _)| angle)))?;
    text_orientation(orientation)
}

/// `text-combine-upright`: whether a column's text is set in the square of one letter.
pub(crate) fn text_combine(value: &str) -> Translation {
    choice(COMBINES, wire::TEXT_COMBINE, value)
}
