//! The translators: a declaration's value in, the style keys it writes out, or the reason it cannot.

mod containers;
mod layout;
mod paint;

use crate::javascript::number::js_trim;
use crate::javascript::object::JsObject;
use crate::javascript::object::WireValue;
use crate::values::value::parse_length;
use crate::values::Translation;

pub(crate) use containers::container;
pub(crate) use containers::container_name;
pub(crate) use containers::container_type;
pub(crate) use layout::align_self;
pub(crate) use layout::aspect_ratio;
pub(crate) use layout::box_sides;
pub(crate) use layout::flex_grow;
pub(crate) use layout::grid_columns;
pub(crate) use layout::pair;
pub(crate) use layout::size;
pub(crate) use paint::border;
pub(crate) use paint::color;
pub(crate) use paint::cursor;
pub(crate) use paint::font_family;
pub(crate) use paint::font_weight;
pub(crate) use paint::scrollbar_color;
pub(crate) use paint::text_decoration;

const MAX_BOX_VALUES: usize = 4;

const LEFT_SIDE: usize = 3;

const MAX_GAP_VALUES: usize = 2;

const BORDER_PARTS: usize = 3;

const CONTAINER_NAME_MAX: usize = 4;

const AUTO: &str = "auto";

const INHERIT: &str = "inherit";

pub(crate) const DISPLAYS: &[&str] = &["block", "flex", "grid", "none"];

pub(crate) const DIRECTIONS: &[&str] = &["row", "column"];

pub(crate) const ALIGNS: &[&str] = &["start", "center", "end", "stretch"];

pub(crate) const JUSTIFIES: &[&str] = &["start", "center", "end"];

pub(crate) const FONT_STYLES: &[&str] = &["normal", "italic"];

pub(crate) const SCROLLBAR_WIDTHS: &[&str] = &["auto", "thin", "none"];

const DECORATIONS: &[&str] = &["none", "underline"];

const CURSORS: &[&str] = &[
    AUTO,
    "default",
    "pointer",
    "text",
    "wait",
    "progress",
    "not-allowed",
    "crosshair",
    "move",
    "grab",
    "grabbing",
];

const CONTAINER_TYPES: &[&str] = &["normal", "size", "inline-size"];

const ALIGNMENT_ALIASES: [(&str, &str); 3] = [
    ("flex-start", "start"),
    ("flex-end", "end"),
    ("normal", "start"),
];

const GENERIC_FAMILIES: [(&str, &str); 3] = [
    ("monospace", "Monospaced"),
    ("sans-serif", "SansSerif"),
    ("serif", "Serif"),
];

#[expect(
    clippy::unnecessary_wraps,
    reason = "every translator answers a `Translation`"
)]
fn single(key: &'static str, value: WireValue) -> Translation {
    let mut object = JsObject::new();
    object.insert(key, value);
    Ok(object)
}

/// A length in px, never negative.
pub(crate) fn pixels(key: &'static str, value: &str) -> Translation {
    match parse_length(value) {
        Some(length) if length >= 0.0 => single(key, WireValue::Number(length)),
        _ => Err(format!(
            "\"{value}\" is not a length in px (a size is \"0\" or a number of px)"
        )),
    }
}

/// One keyword of a list, through the aliases when `is_aligned`.
pub(crate) fn keyword(
    list: &[&str],
    key: &'static str,
    value: &str,
    is_aligned: bool,
) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let aliased = ALIGNMENT_ALIASES
        .iter()
        .find(|(alias, _)| is_aligned && *alias == lower)
        .map_or(lower.as_str(), |(_, target)| *target);
    if list.contains(&aliased) {
        return single(key, WireValue::Text(aliased.to_owned()));
    }

    Err(format!(
        "\"{value}\" is not supported (supported: {})",
        list.join(", ")
    ))
}
