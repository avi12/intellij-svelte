//! Grids and positioned elements.

use crate::values::keys::wire;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::translate::grid;
use crate::values::translate::inset;
use crate::values::translate::inset_block;
use crate::values::translate::inset_inline;
use crate::values::translate::offset;
use crate::values::translate::position;
use crate::values::translate::z_index;

use crate::values::properties::Translator::Function;

const OFFSET_KEYS: [&str; 4] = [wire::TOP, wire::RIGHT, wire::BOTTOM, wire::LEFT];

const TEMPLATE_KEYS: [&str; 3] = [wire::GRID_ROWS, wire::GRID_COLUMNS, wire::GRID_AREAS];

const GRID_KEYS: [&str; 6] = [
    wire::GRID_ROWS,
    wire::GRID_COLUMNS,
    wire::GRID_AREAS,
    wire::GRID_AUTO_ROWS,
    wire::GRID_AUTO_COLUMNS,
    wire::GRID_AUTO_FLOW,
];

const ROW_KEYS: [&str; 2] = [wire::GRID_ROW_START, wire::GRID_ROW_END];

const COLUMN_KEYS: [&str; 2] = [wire::GRID_COLUMN_START, wire::GRID_COLUMN_END];

const AREA_KEYS: [&str; 4] = [
    wire::GRID_ROW_START,
    wire::GRID_COLUMN_START,
    wire::GRID_ROW_END,
    wire::GRID_COLUMN_END,
];

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "grid-template-columns",
        plain(
            &[wire::GRID_COLUMNS],
            Function(|value| grid::grid_tracks(wire::GRID_COLUMNS, value)),
        ),
    ),
    (
        "grid-template-rows",
        plain(
            &[wire::GRID_ROWS],
            Function(|value| grid::grid_tracks(wire::GRID_ROWS, value)),
        ),
    ),
    (
        "grid-template-areas",
        plain(&[wire::GRID_AREAS], Function(grid::grid_template_areas)),
    ),
    (
        "grid-template",
        plain(&TEMPLATE_KEYS, Function(grid::grid_template)),
    ),
    ("grid", plain(&GRID_KEYS, Function(grid::grid))),
    (
        "grid-auto-columns",
        plain(
            &[wire::GRID_AUTO_COLUMNS],
            Function(|value| grid::grid_auto_tracks(wire::GRID_AUTO_COLUMNS, value)),
        ),
    ),
    (
        "grid-auto-rows",
        plain(
            &[wire::GRID_AUTO_ROWS],
            Function(|value| grid::grid_auto_tracks(wire::GRID_AUTO_ROWS, value)),
        ),
    ),
    (
        "grid-auto-flow",
        plain(&[wire::GRID_AUTO_FLOW], Function(grid::grid_auto_flow)),
    ),
    (
        "fit-tolerance",
        plain(&[wire::FIT_TOLERANCE], Function(grid::fit_tolerance)),
    ),
    ("grid-area", plain(&AREA_KEYS, Function(grid::grid_area))),
    (
        "grid-row",
        plain(
            &ROW_KEYS,
            Function(|value| grid::grid_lines(ROW_KEYS, value)),
        ),
    ),
    (
        "grid-column",
        plain(
            &COLUMN_KEYS,
            Function(|value| grid::grid_lines(COLUMN_KEYS, value)),
        ),
    ),
    (
        "grid-row-start",
        plain(
            &[wire::GRID_ROW_START],
            Function(|value| grid::grid_line(wire::GRID_ROW_START, value)),
        ),
    ),
    (
        "grid-row-end",
        plain(
            &[wire::GRID_ROW_END],
            Function(|value| grid::grid_line(wire::GRID_ROW_END, value)),
        ),
    ),
    (
        "grid-column-start",
        plain(
            &[wire::GRID_COLUMN_START],
            Function(|value| grid::grid_line(wire::GRID_COLUMN_START, value)),
        ),
    ),
    (
        "grid-column-end",
        plain(
            &[wire::GRID_COLUMN_END],
            Function(|value| grid::grid_line(wire::GRID_COLUMN_END, value)),
        ),
    ),
    ("z-index", plain(&[wire::Z_INDEX], Function(z_index))),
    ("position", plain(&[wire::POSITION], Function(position))),
    ("inset", plain(&OFFSET_KEYS, Function(inset))),
    (
        "inset-inline",
        plain(&[wire::LEFT, wire::RIGHT], Function(inset_inline)),
    ),
    (
        "inset-block",
        plain(&[wire::TOP, wire::BOTTOM], Function(inset_block)),
    ),
    (
        "top",
        plain(&[wire::TOP], Function(|value| offset(wire::TOP, value))),
    ),
    (
        "right",
        plain(&[wire::RIGHT], Function(|value| offset(wire::RIGHT, value))),
    ),
    (
        "bottom",
        plain(
            &[wire::BOTTOM],
            Function(|value| offset(wire::BOTTOM, value)),
        ),
    ),
    (
        "left",
        plain(&[wire::LEFT], Function(|value| offset(wire::LEFT, value))),
    ),
    (
        "inset-inline-start",
        plain(&[wire::LEFT], Function(|value| offset(wire::LEFT, value))),
    ),
    (
        "inset-inline-end",
        plain(&[wire::RIGHT], Function(|value| offset(wire::RIGHT, value))),
    ),
    (
        "inset-block-start",
        plain(&[wire::TOP], Function(|value| offset(wire::TOP, value))),
    ),
    (
        "inset-block-end",
        plain(
            &[wire::BOTTOM],
            Function(|value| offset(wire::BOTTOM, value)),
        ),
    ),
];

pub(super) const DOCS: &[DocRow] = &[
    (&["grid-template-columns", "grid-template-rows"], "tracks (px, %, fr, auto, min-content, max-content, minmax(), fit-content(), repeat() with a count, auto-fill or auto-fit), [line names], subgrid, none", "the columns and the rows of a grid"),
    (&["grid-template-areas"], "quoted rows of names, none", "names the cells of a grid; a name over several cells makes one area"),
    (&["grid-template", "grid"], "rows / columns, quoted rows of names with their heights, auto-flow, none", "the tracks and the areas of a grid at once"),
    (&["grid-auto-columns", "grid-auto-rows"], "tracks", "the size of the columns and rows the grid adds for children past the ones it names"),
    (&["grid-auto-flow"], "row, column, dense", "whether children fill the grid row by row or column by column; dense goes back to fill holes"),
    (&["fit-tolerance"], "normal, infinite, px, %", "how much longer than the shortest a lane of a display: grid-lanes panel may be and still be filled in turn"),
    (&["grid-row", "grid-column", "grid-row-start", "grid-row-end", "grid-column-start", "grid-column-end"], "a line number (negative from the end), a line or area name, span, auto", "the lines this child starts and ends at"),
    (&["grid-area"], "an area name, up to four lines, auto", "puts this child on the area of that name, or on those lines"),
    (&["position"], "static, relative, absolute, fixed, sticky", "relative moves the element by its offsets; absolute takes it out of the flow and places it in its panel; fixed places it in the whole tool window, dialog or page, above everything; sticky keeps it in view while its scroll pane scrolls"),
    (&["top", "right", "bottom", "left", "inset-inline-start", "inset-inline-end", "inset-block-start", "inset-block-end"], "px, % (may be negative), anchor(), anchor-size(), auto", "the offset from that side, for a positioned element"),
    (&["inset", "inset-inline", "inset-block"], "px, % (one to four), anchor(), anchor-size(), auto", "several offsets at once"),
    (&["z-index"], "integer, auto", "which elements paint on top; positioned elements paint over the rest"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
