//! The translators: a declaration's value in, the style keys it writes out, or the reason it cannot.

use crate::js::number::{is_decimal, js_number, js_trim};
use crate::js::object::{JsObject, WireValue};
use crate::values::keys::{engine, wire};
use crate::values::value::{parse_color, parse_length, split_value};
use crate::values::Translation;

const MAX_BOX_VALUES: usize = 4;
const LEFT_SIDE: usize = 3;
const MAX_GAP_VALUES: usize = 2;
const BOLD_FROM: u32 = 600;
const NORMAL_WEIGHT: f64 = 400.0;
const BOLD_WEIGHT: f64 = 700.0;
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

/// The four sides, in the order a box shorthand writes them.
pub(crate) const SIDES: [&str; 4] = ["Top", "Right", "Bottom", "Left"];

fn single(key: &'static str, value: WireValue) -> Translation {
    let mut object = JsObject::new();
    object.insert(key, value);
    Ok(object)
}

fn lengths_of(parts: &[String]) -> Vec<f64> {
    parts.iter().filter_map(|part| parse_length(part)).collect()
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

/// `padding` and `margin`: one to four lengths, the sides they leave out copied as CSS does.
pub(crate) fn box_sides(keys: &[&'static str; 4], value: &str) -> Translation {
    let parts = split_value(value);
    let lengths = lengths_of(&parts);
    let is_count_valid = (1..=MAX_BOX_VALUES).contains(&parts.len());
    let is_malformed = !is_count_valid || lengths.len() != parts.len();
    if is_malformed {
        return Err(format!("\"{value}\" is not one to four lengths in px"));
    }

    let top = lengths.first().copied().unwrap_or(0.0);
    let right = lengths.get(1).copied().unwrap_or(top);
    let bottom = lengths.get(2).copied().unwrap_or(top);
    let left = lengths.get(LEFT_SIDE).copied().unwrap_or(right);
    let mut object = JsObject::new();
    for (key, side) in keys.iter().zip([top, right, bottom, left]) {
        object.insert(*key, WireValue::Number(side));
    }

    Ok(object)
}

/// One or two lengths written to two keys: an axis's two sides, or the two gaps.
pub(crate) fn pair(keys: [&'static str; 2], value: &str) -> Translation {
    let parts = split_value(value);
    let lengths = lengths_of(&parts);
    let is_valid = (1..=MAX_GAP_VALUES).contains(&parts.len()) && lengths.len() == parts.len();
    if !is_valid {
        return Err(format!("\"{value}\" is not one or two lengths in px"));
    }

    let start = lengths.first().copied().unwrap_or(0.0);
    let end = lengths.get(1).copied().unwrap_or(start);
    let mut object = JsObject::new();
    let [first, second] = keys;
    object.insert(first, WireValue::Number(start));
    object.insert(second, WireValue::Number(end));
    Ok(object)
}

/// `flex` and `flex-grow`: the grow, with a basis of 0 or auto.
pub(crate) fn flex_grow(value: &str) -> Translation {
    let parts = split_value(value);
    let lower = js_trim(value).to_lowercase();
    let is_none = lower == "none";
    if is_none {
        return single(wire::FLEX_GROW, WireValue::Number(0.0));
    }

    let is_auto = lower == AUTO;
    if is_auto {
        return single(wire::FLEX_GROW, WireValue::Number(1.0));
    }

    let grow = parts.first().map_or("", String::as_str);
    let is_basis_zero = parts.iter().skip(1).all(|part| {
        part == AUTO
            || parse_length(part) == Some(0.0)
            || part == "0%"
            || part.bytes().all(|byte| byte.is_ascii_digit()) && !part.is_empty()
    });
    let number = js_number(grow);
    let is_unusable = grow.is_empty() || number.is_nan() || number < 0.0 || !is_basis_zero;
    if is_unusable {
        return Err(format!(
            "\"{value}\" is not supported (supported: a number, \"none\", \"auto\", or \"<grow> <shrink> <basis>\" with a basis of 0 or auto)"
        ));
    }

    single(wire::FLEX_GROW, WireValue::Number(number))
}

fn is_track(track: &str) -> bool {
    track == AUTO
        || track
            .strip_suffix("fr")
            .is_some_and(|amount| is_decimal(amount, false))
}

// `repeat(3, 1fr)`: the count and the track.
fn repeat_of(part: &str) -> Option<(f64, &str)> {
    let inner = part.strip_prefix("repeat(")?.strip_suffix(')')?;
    if inner.contains(')') {
        return None;
    }

    let (count, track) = inner.split_once(',')?;
    let count = js_trim(count);
    let track = js_trim(track);
    let is_count = !count.is_empty() && count.bytes().all(|byte| byte.is_ascii_digit());
    (is_count && !track.is_empty()).then(|| (js_number(count), track))
}

/// `grid-template-columns`: shares of the width, written out one per column.
pub(crate) fn grid_columns(value: &str) -> Translation {
    let mut tracks = Vec::new();
    for part in split_value(value) {
        let (count, track) = repeat_of(&part).unwrap_or((1.0, part.as_str()));
        let is_unusable = !is_track(track) || count < 1.0;
        if is_unusable {
            return Err(format!(
                "\"{part}\" is not supported (supported: \"<n>fr\", \"auto\" and \"repeat(<count>, <n>fr|auto)\")"
            ));
        }

        let mut written = 0.0;
        loop {
            let is_short = written < count;
            if !is_short {
                break;
            }

            tracks.push(track.to_owned());
            written += 1.0;
        }
    }

    if tracks.is_empty() {
        return Err("no column was given".to_owned());
    }

    single(wire::GRID_COLUMNS, WireValue::List(tracks))
}

/// A size in px, `auto`, or a share of the width when the key has a percent key.
pub(crate) fn size(
    key: &'static str,
    percent_key: Option<&'static str>,
    value: &str,
) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let share = lower
        .strip_suffix('%')
        .filter(|amount| is_decimal(amount, false));
    let mut object = JsObject::new();
    if let (Some(percent_key), Some(share)) = (percent_key, share) {
        object.insert(key, WireValue::Null);
        object.insert(percent_key, WireValue::Number(js_number(share)));
        return Ok(object);
    }

    let is_auto = lower == AUTO;
    if is_auto {
        object.insert(key, WireValue::Null);
    } else {
        object = pixels(key, value)?;
    }

    if let Some(percent_key) = percent_key {
        object.insert(percent_key, WireValue::Null);
    }

    Ok(object)
}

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

/// `align-self`: `auto` takes it back out.
pub(crate) fn align_self(value: &str) -> Translation {
    let is_auto = js_trim(value).to_lowercase() == AUTO;
    if is_auto {
        return single(wire::ALIGN_SELF, WireValue::Null);
    }

    keyword(ALIGNS, wire::ALIGN_SELF, value, true)
}

/// `container-type`: `normal` is no container.
pub(crate) fn container_type(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    if !CONTAINER_TYPES.contains(&lower.as_str()) {
        return Err(format!(
            "\"{value}\" is not supported (supported: {})",
            CONTAINER_TYPES.join(", ")
        ));
    }

    let is_normal = lower == "normal";
    single(
        engine::CONTAINER_TYPE,
        if is_normal {
            WireValue::Null
        } else {
            WireValue::Text(lower)
        },
    )
}

fn is_container_name(name: &str) -> bool {
    let unsigned = name.strip_prefix('-').unwrap_or(name);
    let mut chars = unsigned.chars();
    let is_first = chars
        .next()
        .is_some_and(|first| first.is_ascii_alphabetic() || first == '_');
    is_first
        && chars.all(|character| {
            character.is_ascii_alphanumeric() || character == '_' || character == '-'
        })
}

/// `container-name`: one to four names, or `none`.
pub(crate) fn container_name(value: &str) -> Translation {
    let names = split_value(&js_trim(value).to_lowercase());
    let is_none = names.len() == 1 && names.first().is_some_and(|name| name == "none");
    let is_valid = (1..=CONTAINER_NAME_MAX).contains(&names.len())
        && names.iter().all(|name| is_container_name(name));
    if !is_valid {
        return Err(format!(
            "\"{value}\" is not one to {CONTAINER_NAME_MAX} container names, or \"none\""
        ));
    }

    single(
        engine::CONTAINER_NAME,
        if is_none {
            WireValue::Null
        } else {
            WireValue::Text(names.join(" "))
        },
    )
}

/// `container`: `<name> / <type>`.
pub(crate) fn container(value: &str) -> Translation {
    let mut pieces = value.split('/');
    let name = pieces.next().unwrap_or("");
    let kind = pieces.next();
    let is_shape = pieces.next().is_none();
    let named = container_name(name);
    let typed = container_type(kind.unwrap_or("normal"));
    match (is_shape, named, typed) {
        (true, Ok(mut named), Ok(typed)) => {
            named.assign(&typed);
            Ok(named)
        }
        _ => Err(format!(
            "\"{value}\" is not \"<name> / <type>\" (a name, then \"size\" or \"inline-size\")"
        )),
    }
}

/// `aspect-ratio`: `16 / 9`, `1.5` or `auto`.
pub(crate) fn aspect_ratio(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let text = lower.strip_prefix(AUTO).map_or(lower.as_str(), js_trim);
    if text.is_empty() {
        return single(engine::ASPECT_RATIO, WireValue::Null);
    }

    let ratio = match text.split_once('/') {
        Some((top, bottom)) => {
            let (top, bottom) = (top.trim_end(), bottom.trim_start());
            let is_ratio = is_decimal(top, false) && is_decimal(bottom, false);
            if is_ratio {
                js_number(top) / js_number(bottom)
            } else {
                f64::NAN
            }
        }
        None if is_decimal(text, false) => js_number(text),
        None => f64::NAN,
    };
    let is_usable = ratio.is_finite() && ratio > 0.0;
    if is_usable {
        return single(engine::ASPECT_RATIO, WireValue::Number(ratio));
    }

    Err(format!(
        "\"{value}\" is not a ratio such as \"16 / 9\" or \"1.5\", or \"auto\""
    ))
}
