//! The pointer and scroll bars: the translators of what the user works with.

use crate::javascript::number::js_trim;
use crate::javascript::object::JsObject;
use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::translate::keyword;
use crate::values::translate::AUTO;
use crate::values::value::parse_color;
use crate::values::value::split_value;
use crate::values::Translation;

const INHERIT: &str = "inherit";

/// The values of `scrollbar-width`.
pub(crate) const SCROLLBAR_WIDTHS: &[&str] = &["auto", "thin", "none"];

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

/// `scrollbar-color`: `auto`, or the thumb's color and the track's.
pub(crate) fn scrollbar_color(value: &str) -> Translation {
    let parts = split_value(value);
    let mut object = JsObject::new();
    let is_auto = parts.len() == 1
        && parts
            .first()
            .is_some_and(|part| part.to_lowercase() == AUTO);
    if is_auto {
        object.insert(wire::SCROLLBAR_THUMB, WireValue::Null);
        object.insert(wire::SCROLLBAR_TRACK, WireValue::Null);
        return Ok(object);
    }

    let colors: Vec<String> = parts.iter().filter_map(|part| parse_color(part)).collect();
    let [thumb, track] = colors.as_slice() else {
        return Err(format!(
            "\"{value}\" is not \"auto\" or \"<thumb color> <track color>\""
        ));
    };
    let is_unpaired = parts.len() != 2;
    if is_unpaired {
        return Err(format!(
            "\"{value}\" is not \"auto\" or \"<thumb color> <track color>\""
        ));
    }

    object.insert(wire::SCROLLBAR_THUMB, WireValue::Text(thumb.clone()));
    object.insert(wire::SCROLLBAR_TRACK, WireValue::Text(track.clone()));
    Ok(object)
}

/// `cursor`: a keyword; `inherit` writes nothing, so the inherited one stays.
pub(crate) fn cursor(value: &str) -> Translation {
    let is_inherit = js_trim(value).to_lowercase() == INHERIT;
    if is_inherit {
        return Ok(JsObject::new());
    }

    keyword(CURSORS, wire::CURSOR, value, false)
}
