//! Multi-column panels and floats.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::{integer, length};
use crate::values::translate::grid::split_slashes;
use crate::values::translate::{single, AUTO, MAX_GAP_VALUES};
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";

pub(crate) const COLUMN_WRAPS: &[&str] = &[AUTO, "nowrap", "wrap"];
pub(crate) const COLUMN_FILLS: &[&str] = &[AUTO, "balance", "balance-all"];

fn is_auto(value: &str) -> bool {
    value.eq_ignore_ascii_case(AUTO)
}

fn count(text: &str) -> Option<WireValue> {
    integer(text)
        .filter(|number| *number >= 1.0)
        .map(WireValue::Number)
}

fn size(text: &str) -> Option<WireValue> {
    length(&text.to_lowercase())
        .filter(|pixels| *pixels >= 0.0)
        .map(WireValue::Number)
}

/// `column-count`: how many columns at most, or `auto`.
pub(crate) fn column_count(value: &str) -> Translation {
    let text = js_trim(value);
    if is_auto(text) {
        return single(wire::COLUMN_COUNT, WireValue::Null);
    }

    let found =
        count(text).ok_or_else(|| format!("\"{value}\" is not auto or a whole number above 0"))?;
    single(wire::COLUMN_COUNT, found)
}

/// `column-width` and `column-height`: a length, or `auto`.
pub(crate) fn column_size(key: &'static str, value: &str) -> Translation {
    let text = js_trim(value);
    if is_auto(text) {
        return single(key, WireValue::Null);
    }

    let found =
        size(text).ok_or_else(|| format!("\"{value}\" is not auto or a length of 0 or more"))?;
    single(key, found)
}

/// `columns`: a width, a count or both, and the height of the columns after a slash.
pub(crate) fn columns(value: &str) -> Translation {
    let malformed = || {
        format!("\"{value}\" is not a column width, a count or both, with \"/ <column height>\" after them")
    };
    let parts = split_slashes(value);
    let words = split_value(parts.first().copied().unwrap_or_default());
    let is_malformed =
        parts.len() > MAX_GAP_VALUES || words.is_empty() || words.len() > MAX_GAP_VALUES;
    if is_malformed {
        return Err(malformed());
    }

    let (mut width, mut columns) = (WireValue::Null, WireValue::Null);
    for word in words.iter().filter(|word| !is_auto(word)) {
        if let Some(found) = count(word).filter(|_| columns == WireValue::Null) {
            columns = found;
            continue;
        }

        let found = size(word).filter(|_| width == WireValue::Null);
        width = found.ok_or_else(malformed)?;
    }

    let mut object = JsObject::new();
    object.insert(wire::COLUMN_WIDTH, width);
    object.insert(wire::COLUMN_COUNT, columns);
    object.assign(&column_size(
        wire::COLUMN_HEIGHT,
        parts.get(1).copied().unwrap_or(AUTO),
    )?);
    Ok(object)
}

/// A keyword the host reads, the one it does without being told left out.
pub(crate) fn optional_word(
    key: &'static str,
    words: &[&str],
    default: &str,
    value: &str,
) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_default = lower == default;
    if is_default {
        return single(key, WireValue::Null);
    }

    if words.contains(&lower.as_str()) {
        return single(key, WireValue::Text(lower));
    }

    Err(format!(
        "\"{value}\" is not supported (supported: {default}, {})",
        words.join(", ")
    ))
}

/// `column-span`: whether a child runs across every column.
pub(crate) fn column_span(value: &str) -> Translation {
    optional_word(wire::COLUMN_SPAN, &["all"], NONE, value)
}

/// `float`: the side of its block panel a child goes to, with what follows beside it.
pub(crate) fn float(value: &str) -> Translation {
    let sides = &["left", "right", "inline-start", "inline-end"];
    optional_word(wire::FLOAT, sides, NONE, value)
}

/// `clear`: the floats a child starts below.
pub(crate) fn clear(value: &str) -> Translation {
    let sides = &["left", "right", "both", "inline-start", "inline-end"];
    optional_word(wire::CLEAR, sides, NONE, value)
}
