//! Where an element sits outside the flow of its panel, which line it takes, what paints on top,
//! and the named areas of a grid.

use crate::javascript::number::is_decimal;
use crate::javascript::number::js_number;
use crate::javascript::number::js_trim;
use crate::javascript::object::JsObject;
use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::translate::keyword;
use crate::values::translate::single;
use crate::values::translate::AUTO;
use crate::values::translate::MAX_BOX_VALUES;
use crate::values::translate::MAX_GAP_VALUES;
use crate::values::value::parse_length;
use crate::values::value::split_value;
use crate::values::Translation;

/// The values of `position` the host lays out.
pub(crate) const POSITIONS: &[&str] = &["static", "relative", "absolute", "fixed", "sticky"];

/// The four offsets, in the order `inset` lists them.
pub(crate) const OFFSETS: [&str; 4] = [wire::TOP, wire::RIGHT, wire::BOTTOM, wire::LEFT];

/// `position`.
pub(crate) fn position(value: &str) -> Translation {
    keyword(POSITIONS, wire::POSITION, value)
}

// One offset: a length in px that may be negative, or `auto` (none).
fn offset_of(part: &str) -> Option<WireValue> {
    let lower = part.to_lowercase();
    let is_lower_auto = lower == AUTO;
    if is_lower_auto {
        return Some(WireValue::Null);
    }

    parse_length(&lower).map(WireValue::Number)
}

fn offsets(keys: &[&'static str], value: &str, count: usize) -> Translation {
    let parts = split_value(value);
    let values: Vec<WireValue> = parts.iter().filter_map(|part| offset_of(part)).collect();
    let is_valid = (1..=count).contains(&parts.len()) && values.len() == parts.len();
    if !is_valid {
        return Err(format!(
            "\"{value}\" is not up to {count} lengths in px or auto"
        ));
    }

    let mut object = JsObject::new();
    for (i_key, key) in keys.iter().enumerate() {
        // As margin does: right copies top, bottom copies top, left copies right.
        let source = match i_key {
            _ if i_key < values.len() => i_key,
            1 | 2 => 0,
            _ => 1.min(values.len() - 1),
        };
        if let Some(found) = values.get(source) {
            object.insert(*key, found.clone());
        }
    }

    Ok(object)
}

/// `top`, `right`, `bottom`, `left` and the logical one-side insets.
pub(crate) fn offset(key: &'static str, value: &str) -> Translation {
    offsets(&[key], value, 1)
}

/// `inset`: one to four offsets, as `margin` reads them.
pub(crate) fn inset(value: &str) -> Translation {
    let count = split_value(value).len();
    let is_box = (1..=MAX_BOX_VALUES).contains(&count);
    if !is_box {
        return Err(format!(
            "\"{value}\" is not one to four lengths in px or auto"
        ));
    }

    offsets(&OFFSETS, value, MAX_BOX_VALUES)
}

/// `inset-inline`: left and right.
pub(crate) fn inset_inline(value: &str) -> Translation {
    offsets(&[wire::LEFT, wire::RIGHT], value, MAX_GAP_VALUES)
}

/// `inset-block`: top and bottom.
pub(crate) fn inset_block(value: &str) -> Translation {
    offsets(&[wire::TOP, wire::BOTTOM], value, MAX_GAP_VALUES)
}

fn integer_of(value: &str) -> Option<f64> {
    let text = js_trim(value);
    let is_integer = is_decimal(text, true) && !text.contains('.');
    is_integer.then(|| js_number(text))
}

/// `z-index`: an integer, or `auto` (the order of the markup).
pub(crate) fn z_index(value: &str) -> Translation {
    let is_auto = js_trim(value).to_lowercase() == AUTO;
    if is_auto {
        return single(wire::Z_INDEX, WireValue::Null);
    }

    integer_of(value).map_or_else(
        || Err(format!("\"{value}\" is not an integer or auto")),
        |number| single(wire::Z_INDEX, WireValue::Number(number)),
    )
}

/// `order`: an integer; children are laid out by it, then by the markup.
pub(crate) fn order(value: &str) -> Translation {
    integer_of(value).map_or_else(
        || Err(format!("\"{value}\" is not an integer")),
        |number| single(wire::ORDER, WireValue::Number(number)),
    )
}

/// `grid-template-areas`: one quoted row of names each, every row as wide; `none` takes it out.
pub(crate) fn grid_template_areas(value: &str) -> Translation {
    let is_none = js_trim(value).to_lowercase() == "none";
    if is_none {
        return single(wire::GRID_AREAS, WireValue::Null);
    }

    let mut rows = Vec::new();
    let mut width = None;
    for part in split_value(value) {
        let unquoted = part
            .strip_prefix('"')
            .and_then(|rest| rest.strip_suffix('"'))
            .or_else(|| {
                part.strip_prefix('\'')
                    .and_then(|rest| rest.strip_suffix('\''))
            });
        let Some(row) = unquoted else {
            return Err(format!("{part} is not a quoted row of area names"));
        };

        let names: Vec<&str> = row.split_whitespace().collect();
        let is_ragged = width.is_some_and(|columns| columns != names.len()) || names.is_empty();
        if is_ragged {
            return Err(format!(
                "the rows of \"{value}\" do not all have the same number of columns"
            ));
        }

        width = Some(names.len());
        rows.push(names.join(" "));
    }

    if rows.is_empty() {
        return Err("no row was given".to_owned());
    }

    single(wire::GRID_AREAS, WireValue::List(rows))
}

/// `grid-area`: the name of an area of the parent's `grid-template-areas`; `auto` takes it out.
pub(crate) fn grid_area(value: &str) -> Translation {
    let text = js_trim(value);
    let is_text_to_lowercase_auto = text.to_lowercase() == AUTO;
    if is_text_to_lowercase_auto {
        return single(wire::GRID_AREA, WireValue::Null);
    }

    let is_name = text
        .chars()
        .next()
        .is_some_and(|first| first.is_alphabetic() || first == '_')
        && text
            .chars()
            .all(|character| character.is_alphanumeric() || character == '-' || character == '_');
    if !is_name {
        return Err(format!(
            "\"{value}\" is not supported (supported: the name of an area of the parent's grid-template-areas)"
        ));
    }

    single(wire::GRID_AREA, WireValue::Text(text.to_owned()))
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
