//! The lines a child of a grid starts and ends at: `grid-row`, `grid-column`, their longhands and
//! `grid-area`.

use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::translate::grid::{is_name, split_slashes, SPAN};
use crate::values::translate::{single, AUTO, MAX_BOX_VALUES, MAX_GAP_VALUES};
use crate::values::value::split_value;
use crate::values::Translation;

/// `grid-area` lists its lines in this order.
const AREA_KEYS: [&str; MAX_BOX_VALUES] = [
    wire::GRID_ROW_START,
    wire::GRID_COLUMN_START,
    wire::GRID_ROW_END,
    wire::GRID_COLUMN_END,
];

fn unreadable(value: &str) -> String {
    format!(
        "\"{value}\" is not a line of a grid (supported: auto, a number other than 0, a name, span with a number or a name, a number with a name)"
    )
}

fn number_of(part: &str) -> Option<i32> {
    part.parse::<i32>().ok().filter(|number| *number != 0)
}

// `2`, `main`, `2 main`, `span 2`, `span main`, in the order the host reads them
fn line_text(value: &str) -> Option<String> {
    let parts = split_value(value);
    let spans = parts
        .iter()
        .filter(|part| part.eq_ignore_ascii_case(SPAN))
        .count();
    let rest: Vec<&String> = parts
        .iter()
        .filter(|part| !part.eq_ignore_ascii_case(SPAN))
        .collect();
    let numbers: Vec<i32> = rest.iter().filter_map(|part| number_of(part)).collect();
    let names: Vec<&String> = rest.iter().copied().filter(|part| is_name(part)).collect();
    let is_span = spans == 1;
    let is_whole = numbers.len() + names.len() == rest.len();
    let is_shaped = is_whole && !rest.is_empty() && numbers.len() <= 1 && names.len() <= 1;
    // `span` comes first or last, and never spans backwards
    let is_misplaced = is_span
        && !parts
            .first()
            .is_some_and(|part| part.eq_ignore_ascii_case(SPAN))
        && !parts
            .last()
            .is_some_and(|part| part.eq_ignore_ascii_case(SPAN));
    let is_backwards = is_span && numbers.iter().any(|number| *number < 0);
    let is_refused = spans > 1 || !is_shaped || is_misplaced || is_backwards;
    if is_refused {
        return None;
    }

    let mut words: Vec<String> = Vec::new();
    if is_span {
        words.push(SPAN.to_owned());
    }

    words.extend(numbers.iter().map(ToString::to_string));
    words.extend(names.into_iter().cloned());
    Some(words.join(" "))
}

fn line(value: &str) -> Result<WireValue, String> {
    if value.eq_ignore_ascii_case(AUTO) {
        return Ok(WireValue::Null);
    }

    line_text(value)
        .map(WireValue::Text)
        .ok_or_else(|| unreadable(value))
}

// A line left out takes the name of the one it mirrors, and is `auto` otherwise
fn mirrored(value: &str) -> WireValue {
    if is_name(value) {
        WireValue::Text(value.to_owned())
    } else {
        WireValue::Null
    }
}

/// `grid-row-start` and the other three longhands.
pub(crate) fn grid_line(key: &'static str, value: &str) -> Translation {
    single(key, line(value.trim())?)
}

/// `grid-row` and `grid-column`: the line a child starts at, then the one it ends at.
pub(crate) fn grid_lines(keys: [&'static str; 2], value: &str) -> Translation {
    let parts = split_slashes(value);
    let is_too_long = parts.len() > MAX_GAP_VALUES;
    if is_too_long {
        return Err(unreadable(value));
    }

    let [start_key, end_key] = keys;
    let start = parts.first().copied().unwrap_or_default();
    let mut object = JsObject::new();
    object.insert(start_key, line(start)?);
    let end = match parts.get(1) {
        Some(end) => line(end)?,
        None => mirrored(start),
    };
    object.insert(end_key, end);
    Ok(object)
}

/// `grid-area`: the name of an area, or up to four lines.
pub(crate) fn grid_area(value: &str) -> Translation {
    let parts = split_slashes(value);
    let is_too_long = parts.len() > AREA_KEYS.len();
    if is_too_long {
        return Err(unreadable(value));
    }

    let mut object = JsObject::new();
    for (i_key, key) in AREA_KEYS.iter().enumerate() {
        // The end mirrors its own axis's start, the column's start the row's
        let mirrored_index = i_key.saturating_sub(2);
        let written = match (parts.get(i_key), parts.get(mirrored_index)) {
            (Some(part), _) => line(part)?,
            (None, Some(part)) => mirrored(part),
            (None, None) => object
                .get(wire::GRID_COLUMN_START)
                .cloned()
                .unwrap_or(WireValue::Null),
        };
        object.insert(*key, written);
    }

    Ok(object)
}
