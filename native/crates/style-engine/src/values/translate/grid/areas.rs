//! `grid-template-areas`: the cells of a grid by name.

use std::collections::BTreeMap;

use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::translate::grid::NONE;
use crate::values::translate::single;
use crate::values::value::split_value;
use crate::values::Translation;

/// The first and the last cell of an area, and how many cells it has.
struct Spread {
    rows: (usize, usize),
    columns: (usize, usize),
    cells: usize,
}

fn unquoted(part: &str) -> Option<&str> {
    ['"', '\'']
        .iter()
        .find_map(|quote| part.strip_prefix(*quote)?.strip_suffix(*quote))
}

fn is_empty_cell(name: &str) -> bool {
    name.bytes().all(|byte| byte == b'.')
}

// The name of an area whose cells are not one rectangle, which no browser takes
fn torn_area(rows: &[String]) -> Option<String> {
    let mut areas: BTreeMap<&str, Spread> = BTreeMap::new();
    for (i_row, row) in rows.iter().enumerate() {
        for (i_column, name) in row.split(' ').enumerate() {
            if is_empty_cell(name) {
                continue;
            }

            let spread = areas.entry(name).or_insert(Spread {
                rows: (i_row, i_row),
                columns: (i_column, i_column),
                cells: 0,
            });
            spread.rows.1 = i_row;
            spread.columns.0 = spread.columns.0.min(i_column);
            spread.columns.1 = spread.columns.1.max(i_column);
            spread.cells += 1;
        }
    }

    areas
        .into_iter()
        .find(|(_, spread)| {
            let height = spread.rows.1 - spread.rows.0 + 1;
            let width = spread.columns.1 - spread.columns.0 + 1;
            spread.cells != height * width
        })
        .map(|(name, _)| name.to_owned())
}

/// The quoted text as a row of names, `None` for a part that is not quoted.
pub(super) fn area_row(part: &str) -> Option<String> {
    let names: Vec<&str> = unquoted(part)?.split_whitespace().collect();
    Some(names.join(" "))
}

/// Holds the rows against each other: as wide as one another, and each area one rectangle.
pub(super) fn checked_rows(value: &str, rows: &[String]) -> Result<(), String> {
    let width = |row: &String| row.split(' ').filter(|name| !name.is_empty()).count();
    let first = rows.first().map_or(0, width);
    let is_ragged = first == 0 || rows.iter().any(|row| width(row) != first);
    if is_ragged {
        return Err(format!(
            "the rows of \"{value}\" do not all have the same number of columns"
        ));
    }

    match torn_area(rows) {
        Some(name) => Err(format!(
            "the cells called {name} in \"{value}\" do not make one rectangle"
        )),
        None => Ok(()),
    }
}

/// `grid-template-areas`: one quoted row of names each, every row as wide; `none` takes it out.
pub(crate) fn grid_template_areas(value: &str) -> Translation {
    if value.trim().eq_ignore_ascii_case(NONE) {
        return single(wire::GRID_AREAS, WireValue::Null);
    }

    let mut rows = Vec::new();
    for part in split_value(value) {
        let row =
            area_row(&part).ok_or_else(|| format!("{part} is not a quoted row of area names"))?;
        rows.push(row);
    }

    if rows.is_empty() {
        return Err("no row was given".to_owned());
    }

    checked_rows(value, &rows)?;
    single(wire::GRID_AREAS, WireValue::List(rows))
}
