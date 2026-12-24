//! `cursor`: a keyword, or pictures with the point they click with and a keyword to fall back to.

use crate::javascript::number::{is_decimal, js_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::translate::images::picture_uri;
use crate::values::translate::interaction::word_of;
use crate::values::translate::single;
use crate::values::translate::AUTO;
use crate::values::value::split_value;
use crate::values::Translation;

const INHERIT: &str = "inherit";

const URL_CALL: &str = "url(";

const CURSORS: &[&str] = &[
    AUTO,
    "default",
    "none",
    "context-menu",
    "help",
    "pointer",
    "progress",
    "wait",
    "cell",
    "crosshair",
    "text",
    "vertical-text",
    "alias",
    "copy",
    "move",
    "no-drop",
    "not-allowed",
    "grab",
    "grabbing",
    "all-scroll",
    "col-resize",
    "row-resize",
    "n-resize",
    "e-resize",
    "s-resize",
    "w-resize",
    "ne-resize",
    "nw-resize",
    "se-resize",
    "sw-resize",
    "ew-resize",
    "ns-resize",
    "nesw-resize",
    "nwse-resize",
    "zoom-in",
    "zoom-out",
];

fn is_picture(written: &str) -> bool {
    written.to_lowercase().starts_with(URL_CALL)
}

// A picture, and the point of it that clicks when one is written.
fn picture(written: &str) -> Result<WireValue, String> {
    let parts = split_value(written);
    let (address, point) = match parts.as_slice() {
        [address] => (address, None),
        [address, across, down] if is_decimal(across, true) && is_decimal(down, true) => {
            (address, Some((across, down)))
        }
        _ => {
            return Err(format!(
                "\"{written}\" is not \"url(<picture>)\", with the point that clicks after it as two numbers"
            ))
        }
    };
    let mut object = JsObject::new();
    object.insert("uri", WireValue::Text(picture_uri(address)?));
    if let Some((across, down)) = point {
        object.insert("x", WireValue::Number(js_number(across)));
        object.insert("y", WireValue::Number(js_number(down)));
    }

    Ok(WireValue::Object(object))
}

/// `cursor`: a keyword, after any number of pictures to try first; `inherit` writes nothing, so the
/// inherited one stays.
pub(crate) fn cursor(value: &str) -> Translation {
    let is_inherit = js_trim(value).to_lowercase() == INHERIT;
    if is_inherit {
        return Ok(JsObject::new());
    }

    let parts = top_level_arguments(value);
    let (last, pictures) = parts.split_last().unwrap_or((&"", &[]));
    if is_picture(last) {
        return Err(format!(
            "\"{value}\" needs a keyword to fall back to at its end, such as \"{last}, auto\""
        ));
    }

    let fallback = WireValue::Text(word_of(CURSORS, last)?);
    if pictures.is_empty() {
        return single(wire::CURSOR, fallback);
    }

    let mut tried = pictures
        .iter()
        .map(|written| picture(written))
        .collect::<Result<Vec<_>, _>>()?;
    tried.push(fallback);
    single(wire::CURSOR, WireValue::Array(tried))
}
