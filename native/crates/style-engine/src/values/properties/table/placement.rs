//! Grids and positioned elements.

use crate::values::keys::wire;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::translate::grid_area;
use crate::values::translate::grid_columns;
use crate::values::translate::grid_rows;
use crate::values::translate::grid_template_areas;
use crate::values::translate::inset;
use crate::values::translate::inset_block;
use crate::values::translate::inset_inline;
use crate::values::translate::offset;
use crate::values::translate::position;
use crate::values::translate::z_index;

use crate::values::properties::Translator::Function;

const OFFSET_KEYS: [&str; 4] = [wire::TOP, wire::RIGHT, wire::BOTTOM, wire::LEFT];

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "grid-template-columns",
        plain(&[wire::GRID_COLUMNS], Function(grid_columns)),
    ),
    (
        "grid-template-rows",
        plain(&[wire::GRID_ROWS], Function(grid_rows)),
    ),
    (
        "grid-template-areas",
        plain(&[wire::GRID_AREAS], Function(grid_template_areas)),
    ),
    ("grid-area", plain(&[wire::GRID_AREA], Function(grid_area))),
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
    (&["grid-template-columns"], "fr, auto, repeat()", "the columns of a grid, by their share of the width"),
    (&["grid-template-rows"], "fr, auto, repeat()", "the rows of a grid, by their share of the height"),
    (&["grid-template-areas"], "quoted rows of names, none", "names the cells of a grid; a name over several cells makes one area"),
    (&["grid-area"], "a name, auto", "puts this child on the area of that name, across all its cells"),
    (&["position"], "static, relative, absolute", "relative moves the element by its offsets; absolute takes it out of the flow and places it in its panel"),
    (&["top", "right", "bottom", "left", "inset-inline-start", "inset-inline-end", "inset-block-start", "inset-block-end"], "px (may be negative), auto", "the offset from that side, for a positioned element"),
    (&["inset", "inset-inline", "inset-block"], "px (one to four), auto", "several offsets at once"),
    (&["z-index"], "integer, auto", "which elements paint on top; positioned elements paint over the rest"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
