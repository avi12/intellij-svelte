//! The outline: a line around the box that takes no room.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::{length, line_width};
use crate::values::translate::boxes::background::{box_color, CURRENT_COLOR};
use crate::values::translate::boxes::borders::Line;
use crate::values::translate::{color, keyword, single, AUTO};
use crate::values::Translation;

/// The styles of a border but `hidden`, and `auto`: the IDE's own focus ring.
const OUTLINE_STYLES: &[&str] = &[
    "none", AUTO, "solid", "dashed", "dotted", "double", "groove", "ridge", "inset", "outset",
];
/// The width of `medium`, what an outline with a style and no width has on the web.
const MEDIUM: f64 = 3.0;

/// `outline-width`: `thin`, `medium`, `thick` or a length.
pub(crate) fn outline_width(value: &str) -> Translation {
    line_width(value).map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not thin, medium, thick or a length in px"
            ))
        },
        |width| single(wire::OUTLINE_WIDTH, WireValue::Number(width)),
    )
}

/// `outline-style`: how the outline's line is drawn.
pub(crate) fn outline_style(value: &str) -> Translation {
    keyword(OUTLINE_STYLES, wire::OUTLINE_STYLE, value, false)
}

// No key is the color of the text, or of the focus ring when the style is `auto`.
fn written_color(color: Option<String>) -> WireValue {
    color
        .filter(|color| color != CURRENT_COLOR)
        .map_or(WireValue::Null, WireValue::Text)
}

/// `outline-color`: a color, or `auto`, which is the text's unless the style is `auto` too.
pub(crate) fn outline_color(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(AUTO) {
        return single(wire::OUTLINE_COLOR, WireValue::Null);
    }

    match box_color(value) {
        Some(found) => single(wire::OUTLINE_COLOR, written_color(Some(found))),
        None => color(wire::OUTLINE_COLOR, value),
    }
}

/// `outline-offset`: the space between the box and its outline, which may be negative.
pub(crate) fn outline_offset(value: &str) -> Translation {
    length(value).map_or_else(
        || Err(format!("\"{value}\" is not a length in px")),
        |offset| single(wire::OUTLINE_OFFSET, WireValue::Number(offset)),
    )
}

/// `outline`: a width, a style and a color; what is left out takes its default.
pub(crate) fn outline(value: &str) -> Translation {
    let line = Line::read(value, OUTLINE_STYLES)?;
    let width = if line.is_none() {
        0.0
    } else {
        line.width.unwrap_or(MEDIUM)
    };
    let style = line.style.unwrap_or_else(|| "solid".to_owned());
    let mut object = JsObject::new();
    object.insert(wire::OUTLINE_WIDTH, WireValue::Number(width));
    object.insert(wire::OUTLINE_STYLE, WireValue::Text(style));
    object.insert(wire::OUTLINE_COLOR, written_color(line.color));
    Ok(object)
}
