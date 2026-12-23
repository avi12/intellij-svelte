//! Lines of text: their height, their indent, the spaces in them and the case they are shown in.

use crate::javascript::number::{is_decimal, js_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::translate::{keyword, single};
use crate::values::value::parse_length;
use crate::values::Translation;

const PERCENT: f64 = 100.0;
const TRANSFORMS: &[&str] = &["none", "uppercase", "lowercase", "capitalize"];

fn line_height_keys(pixels: Option<f64>, ratio: Option<f64>) -> JsObject {
    let number = |value: Option<f64>| value.map_or(WireValue::Null, WireValue::Number);
    let mut object = JsObject::new();
    object.insert(wire::LINE_HEIGHT, number(pixels));
    object.insert(wire::LINE_HEIGHT_RATIO, number(ratio));
    object
}

/// `line-height`: `normal`, a number or a percentage of the font size, or a length in px.
pub(crate) fn line_height(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let unreadable =
        || format!("\"{value}\" is not \"normal\", a number, a percentage or a length in px");
    let is_lower_normal_2 = lower == "normal";
    if is_lower_normal_2 {
        return Ok(line_height_keys(None, None));
    }

    if let Some(pixels) = parse_length(&lower).filter(|pixels| *pixels >= 0.0) {
        return Ok(line_height_keys(Some(pixels), None));
    }

    let (amount, scale) = lower
        .strip_suffix('%')
        .map_or((lower.as_str(), 1.0), |amount| (amount, PERCENT));
    let ratio = Some(amount)
        .filter(|amount| is_decimal(amount, true))
        .map(|amount| js_number(amount) / scale)
        .filter(|ratio| *ratio >= 0.0)
        .ok_or_else(unreadable)?;
    Ok(line_height_keys(None, Some(ratio)))
}

/// `text-transform`: the case the text is shown in.
pub(crate) fn text_transform(value: &str) -> Translation {
    keyword(TRANSFORMS, wire::TEXT_TRANSFORM, value, false)
}

/// `word-spacing`: `normal`, or a length in px that widens the spaces.
pub(crate) fn word_spacing(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_lower_normal = lower == "normal";
    let length = if is_lower_normal {
        Some(0.0)
    } else {
        parse_length(&lower)
    };
    match length {
        Some(length) if length >= 0.0 => single(wire::WORD_SPACING, WireValue::Number(length)),
        Some(_) => Err(format!(
            "\"{value}\" would narrow the spaces, which Swing cannot: only extra space is added"
        )),
        None => Err(format!("\"{value}\" is not \"normal\" or a length in px")),
    }
}

/// `text-indent`: a length in px before the line, which may be negative.
pub(crate) fn text_indent(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    parse_length(&lower).map_or_else(
        || Err(format!("\"{value}\" is not a length in px")),
        |length| single(wire::TEXT_INDENT, WireValue::Number(length)),
    )
}

/// `letter-spacing`: `normal`, or a length in px, which may be negative.
pub(crate) fn letter_spacing(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_normal = lower == "normal";
    let length = if is_normal {
        Some(0.0)
    } else {
        parse_length(&lower)
    };
    length.map_or_else(
        || Err(format!("\"{value}\" is not \"normal\" or a length in px")),
        |length| single(wire::LETTER_SPACING, WireValue::Number(length)),
    )
}
