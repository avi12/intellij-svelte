//! Colours, fonts and borders: the translators that paint.

use crate::javascript::object::JsObject;
use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::translate::single;
use crate::values::translate::BORDER_PARTS;
use crate::values::value::parse_color;
use crate::values::value::parse_length;
use crate::values::value::split_value;
use crate::values::Translation;

/// A color, as `#rrggbb` or `#rrggbbaa`.
pub(crate) fn color(key: &'static str, value: &str) -> Translation {
    parse_color(value).map_or_else(
        || Err(format!("\"{value}\" is not a color (supported: hex, a color name, rgb(), hsl(), hwb(), lab(), lch(), oklab(), oklch(), color() and color-mix())")),
        |color| single(key, WireValue::Text(color)),
    )
}

/// `border`: a width, `solid` or `none`, and a color.
pub(crate) fn border(value: &str) -> Translation {
    let parts = split_value(value);
    let is_malformed = parts.is_empty() || parts.len() > BORDER_PARTS;
    if is_malformed {
        return Err(format!(
            "\"{value}\" is not \"<width> <style> <color>\" (the style is solid or none)"
        ));
    }

    let mut object = JsObject::new();
    for part in &parts {
        let lower = part.to_lowercase();
        let current = match object.get(wire::BORDER_WIDTH) {
            Some(WireValue::Number(width)) => Some(*width),
            _ => None,
        };
        let is_plain_style = lower == "solid" || lower == "none";
        if is_plain_style {
            let is_none = lower == "none";
            let width = if is_none { 0.0 } else { current.unwrap_or(1.0) };
            object.insert(wire::BORDER_WIDTH, WireValue::Number(width));
        } else if let Some(width) = parse_length(&lower) {
            let is_hidden = current == Some(0.0);
            let width = if is_hidden { 0.0 } else { width };
            object.insert(wire::BORDER_WIDTH, WireValue::Number(width));
        } else if let Some(color) = parse_color(&lower) {
            object.insert(wire::BORDER_COLOR, WireValue::Text(color));
        } else {
            return Err(format!(
                "\"{part}\" is not a width in px, solid, none or a color"
            ));
        }
    }

    Ok(object)
}
