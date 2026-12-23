//! Fonts: family, weight, size and the `font` shorthand.

use crate::javascript::number::{js_number, js_trim};
use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::translate::text::lines::line_height;
use crate::values::translate::{single, GENERIC_FAMILIES};
use crate::values::value::{parse_length, split_value};
use crate::values::Translation;

const BOLD_FROM: u32 = 600;
const NORMAL_WEIGHT: f64 = 400.0;
const BOLD_WEIGHT: f64 = 700.0;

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

/// The size of a `font` part, and the line height written after a slash.
fn size_of(part: &str) -> (String, Option<String>) {
    let lower = part.to_lowercase();
    match lower.split_once('/') {
        Some((size, height)) => (size.to_owned(), Some(height.to_owned())),
        None => (lower, None),
    }
}

/// `font`: an optional style and weight, a size in px, then the family.
pub(crate) fn font(value: &str) -> Translation {
    let unreadable = || {
        format!("\"{value}\" is not \"[italic] [<weight>] <size>px <family>\" (a line height goes after the size, as 14px/1.5)")
    };
    let parts = split_value(value);
    let size_at = parts
        .iter()
        .position(|part| parse_length(&size_of(part).0).is_some_and(|size| size > 0.0))
        .ok_or_else(unreadable)?;
    let (before, rest) = parts.split_at(size_at);
    let [size, family @ ..] = rest else {
        return Err(unreadable());
    };
    if family.is_empty() {
        return Err(unreadable());
    }

    let mut style = "normal";
    let mut weight = NORMAL_WEIGHT;
    for part in before {
        let lower = part.to_lowercase();
        match lower.as_str() {
            "normal" => {}
            "italic" => style = "italic",
            "bold" => weight = BOLD_WEIGHT,
            number => {
                weight = js_number(number);
                let is_weight_weight = weight.is_nan() || weight < 1.0;
                if is_weight_weight {
                    return Err(unreadable());
                }
            }
        }
    }

    let mut object = font_family(&family.join(" "))?;
    let (size, height) = size_of(size);
    let size = parse_length(&size).ok_or_else(unreadable)?;
    if let Some(height) = height {
        object.assign(&line_height(&height)?);
    }

    object.insert(wire::FONT_SIZE, WireValue::Number(size));
    object.insert(wire::FONT_WEIGHT, WireValue::Number(weight));
    object.insert(wire::FONT_STYLE, WireValue::Text(style.to_owned()));
    Ok(object)
}
