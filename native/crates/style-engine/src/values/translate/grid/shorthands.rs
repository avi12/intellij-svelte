//! `grid`, `grid-template` and `grid-auto-flow`.

use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::length_percentage;
use crate::values::translate::grid::areas::{area_row, checked_rows};
use crate::values::translate::grid::tracks::{auto_track_list, names_text, track_list, track_text};
use crate::values::translate::grid::{split_slashes, NONE};
use crate::values::translate::{single, AUTO, MAX_GAP_VALUES};
use crate::values::value::split_value;
use crate::values::Translation;

const ROW: &str = "row";
const COLUMN: &str = "column";
const DENSE: &str = "dense";
const AUTO_FLOW: &str = "auto-flow";

fn flow_text(direction: &str, is_dense: bool) -> WireValue {
    WireValue::Text(if is_dense {
        format!("{direction} {DENSE}")
    } else {
        direction.to_owned()
    })
}

/// `grid-auto-flow`: `row` or `column`, `dense`, or both.
pub(crate) fn grid_auto_flow(value: &str) -> Translation {
    let words: Vec<String> = split_value(&value.to_lowercase());
    let is_dense = words.iter().any(|word| word == DENSE);
    let directions: Vec<&String> = words.iter().filter(|word| *word != DENSE).collect();
    let is_direction = |word: &&String| [ROW, COLUMN].contains(&word.as_str());
    let is_shaped = (1..=MAX_GAP_VALUES).contains(&words.len())
        && directions.len() <= 1
        && directions.iter().all(is_direction)
        && words.len() == directions.len() + usize::from(is_dense);
    if !is_shaped {
        return Err(format!(
            "\"{value}\" is not supported (supported: row, column, dense, row dense, column dense)"
        ));
    }

    let direction = directions.first().map_or(ROW, |word| word.as_str());
    single(wire::GRID_AUTO_FLOW, flow_text(direction, is_dense))
}

/// `fit-tolerance`: how much longer than the shortest a lane may be and still be taken in turn.
pub(crate) fn fit_tolerance(value: &str) -> Translation {
    let lower = value.trim().to_lowercase();
    let written = match lower.as_str() {
        "normal" => WireValue::Null,
        "infinite" => WireValue::Text(lower),
        _ => length_percentage(&lower)
            .filter(|length| !length.is_negative())
            .map(|length| length.to_wire())
            .ok_or_else(|| {
                format!(
                    "\"{value}\" is not supported (supported: normal, infinite, a length, a percentage)"
                )
            })?,
    };
    single(wire::FIT_TOLERANCE, written)
}

fn tracks_or_none(value: &str) -> Result<WireValue, String> {
    if value.eq_ignore_ascii_case(NONE) {
        return Ok(WireValue::Null);
    }

    track_list(value).map(WireValue::List)
}

// `[start] "head head" 40px [end] "side main"`: the rows of names, and a track for each
fn named_rows(value: &str, written: &str) -> Result<(Vec<String>, Vec<String>), String> {
    let (mut rows, mut tracks) = (Vec::new(), Vec::new());
    let mut has_size = true;
    for part in split_value(written) {
        if let Some(row) = area_row(&part) {
            if !has_size {
                tracks.push(AUTO.to_owned());
            }

            rows.push(row);
            has_size = false;
            continue;
        }

        if let Some(names) = names_text(&part) {
            if !has_size {
                tracks.push(AUTO.to_owned());
                has_size = true;
            }

            tracks.push(names);
            continue;
        }

        let size = track_text(&part).filter(|_| !has_size);
        let Some(size) = size else {
            return Err(format!(
                "\"{part}\" in \"{value}\" is not a row of names, its height or the names of a line"
            ));
        };
        tracks.push(size);
        has_size = true;
    }

    if !has_size {
        tracks.push(AUTO.to_owned());
    }

    checked_rows(value, &rows)?;
    Ok((rows, tracks))
}

/// `grid-template`: `none`, the rows and the columns, or rows of names with their heights.
pub(crate) fn grid_template(value: &str) -> Translation {
    let mut object = JsObject::new();
    let parts = split_slashes(value);
    let rows = parts.first().copied().unwrap_or_default();
    let columns = parts.get(1).copied();
    let is_none = parts.len() == 1 && rows.eq_ignore_ascii_case(NONE);
    let is_named = rows.contains(['"', '\'']);
    let is_unreadable =
        parts.len() > MAX_GAP_VALUES || (columns.is_none() && !is_none && !is_named);
    if is_unreadable {
        return Err(format!(
            "\"{value}\" is not supported (supported: none, \"<rows> / <columns>\", and quoted rows of area names with their heights and \"/ <columns>\")"
        ));
    }

    let columns = columns.map_or(Ok(WireValue::Null), tracks_or_none)?;
    if is_named {
        let (areas, tracks) = named_rows(value, rows)?;
        object.insert(wire::GRID_ROWS, WireValue::List(tracks));
        object.insert(wire::GRID_COLUMNS, columns);
        object.insert(wire::GRID_AREAS, WireValue::List(areas));
        return Ok(object);
    }

    object.insert(wire::GRID_ROWS, tracks_or_none(rows)?);
    object.insert(wire::GRID_COLUMNS, columns);
    object.insert(wire::GRID_AREAS, WireValue::Null);
    Ok(object)
}

// `auto-flow dense 40px`: whether it is dense, and the tracks the grid adds
fn auto_flow_side(side: &str) -> Option<Result<(bool, WireValue), String>> {
    let words = split_value(side);
    let is_word = |word: &str, wanted: &str| word.eq_ignore_ascii_case(wanted);
    if !words.iter().any(|word| is_word(word, AUTO_FLOW)) {
        return None;
    }

    let is_dense = words.iter().any(|word| is_word(word, DENSE));
    let tracks: Vec<&str> = words
        .iter()
        .map(String::as_str)
        .filter(|word| !is_word(word, AUTO_FLOW) && !is_word(word, DENSE))
        .collect();
    if tracks.is_empty() {
        return Some(Ok((is_dense, WireValue::Null)));
    }

    let read = auto_track_list(&tracks.join(" "));
    Some(read.map(|tracks| (is_dense, WireValue::List(tracks))))
}

/// `grid`: what `grid-template` takes, or one side given and the other left to flow.
pub(crate) fn grid(value: &str) -> Translation {
    let parts = split_slashes(value);
    let mut object = JsObject::new();
    for key in [
        wire::GRID_ROWS,
        wire::GRID_COLUMNS,
        wire::GRID_AREAS,
        wire::GRID_AUTO_ROWS,
        wire::GRID_AUTO_COLUMNS,
        wire::GRID_AUTO_FLOW,
    ] {
        object.insert(key, WireValue::Null);
    }

    let [rows, columns] = parts[..] else {
        object.assign(&grid_template(value)?);
        return Ok(object);
    };

    if let Some(flow) = auto_flow_side(rows) {
        let (is_dense, tracks) = flow?;
        object.insert(wire::GRID_COLUMNS, tracks_or_none(columns)?);
        object.insert(wire::GRID_AUTO_ROWS, tracks);
        object.insert(wire::GRID_AUTO_FLOW, flow_text(ROW, is_dense));
        return Ok(object);
    }

    if let Some(flow) = auto_flow_side(columns) {
        let (is_dense, tracks) = flow?;
        object.insert(wire::GRID_ROWS, tracks_or_none(rows)?);
        object.insert(wire::GRID_AUTO_COLUMNS, tracks);
        object.insert(wire::GRID_AUTO_FLOW, flow_text(COLUMN, is_dense));
        return Ok(object);
    }

    object.assign(&grid_template(value)?);
    Ok(object)
}
