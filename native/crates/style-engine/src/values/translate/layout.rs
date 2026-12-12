//! Boxes, flex and grid: the translators that place and size.

use crate::javascript::number::is_decimal;
use crate::javascript::number::js_number;
use crate::javascript::number::js_trim;
use crate::javascript::object::JsObject;
use crate::javascript::object::WireValue;
use crate::values::keys::engine;
use crate::values::keys::wire;
use crate::values::translate::keyword;
use crate::values::translate::pixels;
use crate::values::translate::single;
use crate::values::translate::ALIGNS;
use crate::values::translate::AUTO;
use crate::values::translate::LEFT_SIDE;
use crate::values::translate::MAX_BOX_VALUES;
use crate::values::translate::MAX_GAP_VALUES;
use crate::values::value::parse_length;
use crate::values::value::split_value;
use crate::values::Translation;

fn lengths_of(parts: &[String]) -> Vec<f64> {
    parts.iter().filter_map(|part| parse_length(part)).collect()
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
    grid_tracks(wire::GRID_COLUMNS, "column", value)
}

/// `grid-template-rows`: shares of the height, written out one per row.
pub(crate) fn grid_rows(value: &str) -> Translation {
    grid_tracks(wire::GRID_ROWS, "row", value)
}

fn grid_tracks(key: &'static str, noun: &str, value: &str) -> Translation {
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
        return Err(format!("no {noun} was given"));
    }

    single(key, WireValue::List(tracks))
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

/// `align-self`: `auto` takes it back out.
pub(crate) fn align_self(value: &str) -> Translation {
    let is_auto = js_trim(value).to_lowercase() == AUTO;
    if is_auto {
        return single(wire::ALIGN_SELF, WireValue::Null);
    }

    keyword(ALIGNS, wire::ALIGN_SELF, value, true)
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
