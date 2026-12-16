//! The translators: a declaration's value in, the style keys it writes out, or the reason it cannot.

mod background;
pub(crate) mod border_sides;
mod containers;
pub(crate) mod content;
mod effects;
mod gradient;
mod layout;
mod paint;
mod placement;
mod shapes;
mod transform;

use crate::javascript::number::js_trim;
use crate::javascript::object::JsObject;
use crate::javascript::object::WireValue;
use crate::values::value::parse_length;
use crate::values::Translation;

pub(crate) use background::background;
pub(crate) use background::background_image;
pub(crate) use background::background_position;
pub(crate) use background::background_repeat;
pub(crate) use background::background_size;
pub(crate) use border_sides::border_block;
pub(crate) use border_sides::border_bottom;
pub(crate) use border_sides::border_inline;
pub(crate) use border_sides::border_left;
pub(crate) use border_sides::border_right;
pub(crate) use border_sides::border_top;
pub(crate) use containers::container;
pub(crate) use containers::container_name;
pub(crate) use containers::container_type;
pub(crate) use content::content;
pub(crate) use effects::box_shadow;
pub(crate) use effects::line_height;
pub(crate) use effects::opacity;
pub(crate) use effects::outline;
pub(crate) use effects::outline_offset;
pub(crate) use effects::outline_style;
pub(crate) use effects::text_indent;
pub(crate) use effects::text_shadow;
pub(crate) use effects::text_transform;
pub(crate) use effects::word_spacing;
pub(crate) use layout::align_self;
pub(crate) use layout::aspect_ratio;
pub(crate) use layout::box_sides;
pub(crate) use layout::grid_columns;
pub(crate) use layout::grid_rows;
pub(crate) use layout::pair;
pub(crate) use layout::size;
pub(crate) use layout::{flex, flex_grow, flex_shrink};
pub(crate) use paint::border;
pub(crate) use paint::color;
pub(crate) use paint::cursor;
pub(crate) use paint::font;
pub(crate) use paint::font_family;
pub(crate) use paint::font_weight;
pub(crate) use paint::letter_spacing;
pub(crate) use paint::scrollbar_color;
pub(crate) use paint::text_decoration;
pub(crate) use placement::flex_flow;
pub(crate) use placement::flex_wrap;
pub(crate) use placement::grid_area;
pub(crate) use placement::grid_template_areas;
pub(crate) use placement::impossible_value;
pub(crate) use placement::inset;
pub(crate) use placement::inset_block;
pub(crate) use placement::inset_inline;
pub(crate) use placement::offset;
pub(crate) use placement::order;
pub(crate) use placement::overflow;
pub(crate) use placement::overflow_x;
pub(crate) use placement::overflow_y;
pub(crate) use placement::position;
pub(crate) use placement::z_index;
pub(crate) use transform::filter;
pub(crate) use transform::rotate;
pub(crate) use transform::scale;
pub(crate) use transform::transform;
pub(crate) use transform::transform_origin;
pub(crate) use transform::translate;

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

const DECORATIONS: &[&str] = &["none", "underline", "line-through"];

pub(crate) const TEXT_ALIGNS: &[&str] = &["start", "center", "end", "left", "right"];

pub(crate) const WHITE_SPACES: &[&str] = &["normal", "pre-wrap", "pre", "nowrap"];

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
