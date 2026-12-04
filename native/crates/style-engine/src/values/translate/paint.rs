//! Colours, fonts, borders and cursors: the translators that paint.

use crate::javascript::number::js_number;
use crate::javascript::number::js_trim;
use crate::javascript::object::JsObject;
use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::translate::keyword;
use crate::values::translate::single;
use crate::values::translate::AUTO;
use crate::values::translate::BORDER_PARTS;
use crate::values::translate::CURSORS;
use crate::values::translate::DECORATIONS;
use crate::values::translate::GENERIC_FAMILIES;
use crate::values::translate::INHERIT;
use crate::values::value::parse_color;
use crate::values::value::parse_length;
use crate::values::value::split_value;
use crate::values::Translation;

const BOLD_FROM: u32 = 600;

const NORMAL_WEIGHT: f64 = 400.0;

const BOLD_WEIGHT: f64 = 700.0;

/// A color, as `#rrggbb` or `#rrggbbaa`.
pub(crate) fn color(key: &'static str, value: &str) -> Translation {
    parse_color(value).map_or_else(
        || Err(format!("\"{value}\" is not a color (supported: #rgb, #rrggbb, #rrggbbaa, rgb(), rgba(), and a few names)")),
        |color| single(key, WireValue::Text(color)),
    )
}

/// `font-weight`: a number, `normal` or `bold`.
pub(crate) fn font_weight(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let weight = match lower.as_str() {
        "normal" => NORMAL_WEIGHT,
        "bold" => BOLD_WEIGHT,
        other => js_number(other),
    };
    let is_unusable = weight.is_nan() || weight < 1.0;
    if is_unusable {
        return Err(format!("\"{value}\" is not a weight (supported: normal, bold and a number; {BOLD_FROM} and up is bold)"));
    }

    single(wire::FONT_WEIGHT, WireValue::Number(weight))
}

/// `font-family`: the first family, a generic one by the IDE's name for it.
pub(crate) fn font_family(value: &str) -> Translation {
    let first = value.split(',').next().map_or("", js_trim);
    let unquoted = first.strip_prefix(['"', '\'']).unwrap_or(first);
    let unquoted = unquoted.strip_suffix(['"', '\'']).unwrap_or(unquoted);
    let lower = unquoted.to_lowercase();
    let family = GENERIC_FAMILIES
        .iter()
        .find(|(name, _)| *name == lower)
        .map_or(unquoted, |(_, family)| *family);
    single(wire::FONT_FAMILY, WireValue::Text(family.to_owned()))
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

/// `text-decoration`: its line, `none` or `underline`.
pub(crate) fn text_decoration(value: &str) -> Translation {
    let parts = split_value(value);
    keyword(
        DECORATIONS,
        wire::TEXT_DECORATION,
        parts.first().map_or("", String::as_str),
        false,
    )
}

/// `cursor`: a keyword; `inherit` writes nothing, so the inherited one stays.
pub(crate) fn cursor(value: &str) -> Translation {
    let is_inherit = js_trim(value).to_lowercase() == INHERIT;
    if is_inherit {
        return Ok(JsObject::new());
    }

    keyword(CURSORS, wire::CURSOR, value, false)
}
