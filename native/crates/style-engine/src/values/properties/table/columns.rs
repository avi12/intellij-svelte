//! Multi-column panels, floats, and the lines a panel draws in its gaps.

use crate::values::keys::wire;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::Translator::Function;
use crate::values::translate::placement::columns;
use crate::values::translate::placement::float_shape;
use crate::values::translate::placement::rules;

const COLUMN_RULE: [&str; 3] = [
    wire::COLUMN_RULE_WIDTH,
    wire::COLUMN_RULE_STYLE,
    wire::COLUMN_RULE_COLOR,
];
const ROW_RULE: [&str; 3] = [
    wire::ROW_RULE_WIDTH,
    wire::ROW_RULE_STYLE,
    wire::ROW_RULE_COLOR,
];
const RULE: [&str; 6] = [
    wire::COLUMN_RULE_WIDTH,
    wire::COLUMN_RULE_STYLE,
    wire::COLUMN_RULE_COLOR,
    wire::ROW_RULE_WIDTH,
    wire::ROW_RULE_STYLE,
    wire::ROW_RULE_COLOR,
];
const COLUMNS: [&str; 3] = [wire::COLUMN_WIDTH, wire::COLUMN_COUNT, wire::COLUMN_HEIGHT];
const BREAKS: [&str; 2] = [wire::COLUMN_RULE_BREAK, wire::ROW_RULE_BREAK];
const VISIBILITIES: [&str; 2] = [wire::COLUMN_RULE_VISIBILITY, wire::ROW_RULE_VISIBILITY];

/// The insets of a line where nothing crosses it (a cap) or another line does (a junction), at its
/// start and at its end.
type Ends = [&'static str; 2];
const COLUMN_CAP: Ends = [
    wire::COLUMN_RULE_INSET_CAP_START,
    wire::COLUMN_RULE_INSET_CAP_END,
];
const COLUMN_JUNCTION: Ends = [
    wire::COLUMN_RULE_INSET_JUNCTION_START,
    wire::COLUMN_RULE_INSET_JUNCTION_END,
];
const ROW_CAP: Ends = [wire::ROW_RULE_INSET_CAP_START, wire::ROW_RULE_INSET_CAP_END];
const ROW_JUNCTION: Ends = [
    wire::ROW_RULE_INSET_JUNCTION_START,
    wire::ROW_RULE_INSET_JUNCTION_END,
];
const COLUMN_STARTS: Ends = [COLUMN_CAP[0], COLUMN_JUNCTION[0]];
const COLUMN_ENDS: Ends = [COLUMN_CAP[1], COLUMN_JUNCTION[1]];
const ROW_STARTS: Ends = [ROW_CAP[0], ROW_JUNCTION[0]];
const ROW_ENDS: Ends = [ROW_CAP[1], ROW_JUNCTION[1]];
const STARTS: [&str; 4] = [
    COLUMN_STARTS[0],
    COLUMN_STARTS[1],
    ROW_STARTS[0],
    ROW_STARTS[1],
];
const ENDS: [&str; 4] = [COLUMN_ENDS[0], COLUMN_ENDS[1], ROW_ENDS[0], ROW_ENDS[1]];
const COLUMN_INSETS: [&str; 4] = [
    COLUMN_CAP[0],
    COLUMN_CAP[1],
    COLUMN_JUNCTION[0],
    COLUMN_JUNCTION[1],
];
const ROW_INSETS: [&str; 4] = [ROW_CAP[0], ROW_CAP[1], ROW_JUNCTION[0], ROW_JUNCTION[1]];

macro_rules! inset {
    ($keys:expr) => {
        plain(&$keys, Function(|value| rules::rule_inset(&$keys, value)))
    };
}

macro_rules! ends {
    ($($keys:expr),+) => {
        plain(
            &CAPS_OR_JUNCTIONS,
            Function(|value| rules::rule_inset_ends(&[$($keys),+], value)),
        )
    };
}

/// Every key an inset shorthand may write.
const CAPS_OR_JUNCTIONS: [&str; 8] = [
    COLUMN_CAP[0],
    COLUMN_CAP[1],
    COLUMN_JUNCTION[0],
    COLUMN_JUNCTION[1],
    ROW_CAP[0],
    ROW_CAP[1],
    ROW_JUNCTION[0],
    ROW_JUNCTION[1],
];

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "column-count",
        plain(&[wire::COLUMN_COUNT], Function(columns::column_count)),
    ),
    (
        "column-width",
        plain(
            &[wire::COLUMN_WIDTH],
            Function(|value| columns::column_size(wire::COLUMN_WIDTH, value)),
        ),
    ),
    (
        "column-height",
        plain(
            &[wire::COLUMN_HEIGHT],
            Function(|value| columns::column_size(wire::COLUMN_HEIGHT, value)),
        ),
    ),
    ("columns", plain(&COLUMNS, Function(columns::columns))),
    (
        "shape-outside",
        plain(&[wire::SHAPE_OUTSIDE], Function(float_shape::shape_outside)),
    ),
    (
        "shape-margin",
        plain(&[wire::SHAPE_MARGIN], Function(float_shape::shape_margin)),
    ),
    (
        "shape-image-threshold",
        plain(
            &[wire::SHAPE_IMAGE_THRESHOLD],
            Function(float_shape::shape_image_threshold),
        ),
    ),
    (
        "column-wrap",
        plain(
            &[wire::COLUMN_WRAP],
            Function(|value| {
                columns::optional_word(wire::COLUMN_WRAP, columns::COLUMN_WRAPS, "auto", value)
            }),
        ),
    ),
    (
        "column-fill",
        plain(
            &[wire::COLUMN_FILL],
            Function(|value| {
                columns::optional_word(wire::COLUMN_FILL, columns::COLUMN_FILLS, "balance", value)
            }),
        ),
    ),
    (
        "column-span",
        plain(&[wire::COLUMN_SPAN], Function(columns::column_span)),
    ),
    ("float", plain(&[wire::FLOAT], Function(columns::float))),
    ("clear", plain(&[wire::CLEAR], Function(columns::clear))),
    (
        "column-rule",
        plain(
            &COLUMN_RULE,
            Function(|value| rules::rule(&[rules::COLUMN], value)),
        ),
    ),
    (
        "row-rule",
        plain(
            &ROW_RULE,
            Function(|value| rules::rule(&[rules::ROW], value)),
        ),
    ),
    (
        "rule",
        plain(
            &RULE,
            Function(|value| rules::rule(&[rules::COLUMN, rules::ROW], value)),
        ),
    ),
    (
        "column-rule-width",
        plain(
            &[wire::COLUMN_RULE_WIDTH],
            Function(|value| rules::rule_width(&[rules::COLUMN], value)),
        ),
    ),
    (
        "row-rule-width",
        plain(
            &[wire::ROW_RULE_WIDTH],
            Function(|value| rules::rule_width(&[rules::ROW], value)),
        ),
    ),
    (
        "rule-width",
        plain(
            &[wire::COLUMN_RULE_WIDTH, wire::ROW_RULE_WIDTH],
            Function(|value| rules::rule_width(&[rules::COLUMN, rules::ROW], value)),
        ),
    ),
    (
        "column-rule-style",
        plain(
            &[wire::COLUMN_RULE_STYLE],
            Function(|value| rules::rule_style(&[rules::COLUMN], value)),
        ),
    ),
    (
        "row-rule-style",
        plain(
            &[wire::ROW_RULE_STYLE],
            Function(|value| rules::rule_style(&[rules::ROW], value)),
        ),
    ),
    (
        "rule-style",
        plain(
            &[wire::COLUMN_RULE_STYLE, wire::ROW_RULE_STYLE],
            Function(|value| rules::rule_style(&[rules::COLUMN, rules::ROW], value)),
        ),
    ),
    (
        "column-rule-color",
        plain(
            &[wire::COLUMN_RULE_COLOR],
            Function(|value| rules::rule_color(&[rules::COLUMN], value)),
        ),
    ),
    (
        "row-rule-color",
        plain(
            &[wire::ROW_RULE_COLOR],
            Function(|value| rules::rule_color(&[rules::ROW], value)),
        ),
    ),
    (
        "rule-color",
        plain(
            &[wire::COLUMN_RULE_COLOR, wire::ROW_RULE_COLOR],
            Function(|value| rules::rule_color(&[rules::COLUMN, rules::ROW], value)),
        ),
    ),
    (
        "column-rule-break",
        plain(
            &[wire::COLUMN_RULE_BREAK],
            Function(|value| {
                rules::rule_keyword(&[wire::COLUMN_RULE_BREAK], rules::RULE_BREAKS, value)
            }),
        ),
    ),
    (
        "row-rule-break",
        plain(
            &[wire::ROW_RULE_BREAK],
            Function(|value| {
                rules::rule_keyword(&[wire::ROW_RULE_BREAK], rules::RULE_BREAKS, value)
            }),
        ),
    ),
    (
        "rule-break",
        plain(
            &BREAKS,
            Function(|value| rules::rule_keyword(&BREAKS, rules::RULE_BREAKS, value)),
        ),
    ),
    (
        "column-rule-visibility-items",
        plain(
            &[wire::COLUMN_RULE_VISIBILITY],
            Function(|value| {
                rules::rule_keyword(
                    &[wire::COLUMN_RULE_VISIBILITY],
                    rules::RULE_VISIBILITIES,
                    value,
                )
            }),
        ),
    ),
    (
        "row-rule-visibility-items",
        plain(
            &[wire::ROW_RULE_VISIBILITY],
            Function(|value| {
                rules::rule_keyword(
                    &[wire::ROW_RULE_VISIBILITY],
                    rules::RULE_VISIBILITIES,
                    value,
                )
            }),
        ),
    ),
    (
        "rule-visibility-items",
        plain(
            &VISIBILITIES,
            Function(|value| rules::rule_keyword(&VISIBILITIES, rules::RULE_VISIBILITIES, value)),
        ),
    ),
    (
        "rule-overlap",
        plain(
            &[wire::RULE_OVERLAP],
            Function(|value| {
                rules::rule_keyword(&[wire::RULE_OVERLAP], rules::RULE_OVERLAPS, value)
            }),
        ),
    ),
    ("column-rule-inset-cap-start", inset!([COLUMN_CAP[0]])),
    ("column-rule-inset-cap-end", inset!([COLUMN_CAP[1]])),
    (
        "column-rule-inset-junction-start",
        inset!([COLUMN_JUNCTION[0]]),
    ),
    (
        "column-rule-inset-junction-end",
        inset!([COLUMN_JUNCTION[1]]),
    ),
    ("row-rule-inset-cap-start", inset!([ROW_CAP[0]])),
    ("row-rule-inset-cap-end", inset!([ROW_CAP[1]])),
    ("row-rule-inset-junction-start", inset!([ROW_JUNCTION[0]])),
    ("row-rule-inset-junction-end", inset!([ROW_JUNCTION[1]])),
    ("column-rule-inset-start", inset!(COLUMN_STARTS)),
    ("column-rule-inset-end", inset!(COLUMN_ENDS)),
    ("row-rule-inset-start", inset!(ROW_STARTS)),
    ("row-rule-inset-end", inset!(ROW_ENDS)),
    ("rule-inset-start", inset!(STARTS)),
    ("rule-inset-end", inset!(ENDS)),
    ("column-rule-inset-cap", ends!(COLUMN_CAP)),
    ("column-rule-inset-junction", ends!(COLUMN_JUNCTION)),
    ("row-rule-inset-cap", ends!(ROW_CAP)),
    ("row-rule-inset-junction", ends!(ROW_JUNCTION)),
    ("rule-inset-cap", ends!(COLUMN_CAP, ROW_CAP)),
    ("rule-inset-junction", ends!(COLUMN_JUNCTION, ROW_JUNCTION)),
    (
        "column-rule-inset",
        plain(
            &COLUMN_INSETS,
            Function(|value| rules::rule_insets(&[COLUMN_CAP], &[COLUMN_JUNCTION], value)),
        ),
    ),
    (
        "row-rule-inset",
        plain(
            &ROW_INSETS,
            Function(|value| rules::rule_insets(&[ROW_CAP], &[ROW_JUNCTION], value)),
        ),
    ),
    (
        "rule-inset",
        plain(
            &CAPS_OR_JUNCTIONS,
            Function(|value| {
                rules::rule_insets(
                    &[COLUMN_CAP, ROW_CAP],
                    &[COLUMN_JUNCTION, ROW_JUNCTION],
                    value,
                )
            }),
        ),
    ),
];

#[rustfmt::skip]
pub(super) const DOCS: &[DocRow] = &[
    (&["columns", "column-width", "column-count"], "a length, a number or both, auto", "lays the children of a block panel out in columns, one filled after another; a child is never cut in two between columns"),
    (&["column-height", "column-wrap"], "a length, auto; auto, nowrap, wrap", "how tall the columns are, and whether those past the last one start a new row of columns"),
    (&["column-fill"], "balance, auto, balance-all", "whether the columns are about as tall as each other or filled one by one to the panel's height"),
    (&["column-span"], "none, all", "whether a child runs across every column"),
    (&["float"], "none, left, right, inline-start, inline-end", "puts a child of a block panel at that side, with the children after it beside it"),
    (&["clear"], "none, left, right, both, inline-start, inline-end", "starts a child below the floats of that side"),
    (&["shape-outside"], "none, a box, a shape such as circle(), url(), a gradient", "the outline of a float that the children beside it follow"),
    (&["shape-margin", "shape-image-threshold"], "a length, %; a number from 0 to 1", "how far they stay from the outline, and how opaque a picture is where it counts"),
    (&["column-rule", "row-rule", "rule"], "width style color, several with commas and repeat()", "the line drawn in each gap between columns, between rows, or in both"),
    (&["column-rule-width", "row-rule-width", "rule-width"], "a length, thin, medium, thick, repeat()", "how thick the lines in the gaps are"),
    (&["column-rule-style", "row-rule-style", "rule-style"], "none, hidden, solid, dashed, dotted, double, groove, ridge, inset, outset, repeat()", "how the lines in the gaps are drawn"),
    (&["column-rule-color", "row-rule-color", "rule-color"], "color, repeat()", "the color of the lines in the gaps"),
    (&["column-rule-break", "row-rule-break", "rule-break"], "normal, none, intersection", "where the lines in the gaps are interrupted: by a child across the gap, never, or at every gap they cross"),
    (&["column-rule-visibility-items", "row-rule-visibility-items", "rule-visibility-items"], "normal, all, around, between", "whether lines are drawn beside empty cells"),
    (&["rule-overlap"], "row-over-column, column-over-row", "which lines lie on top where they cross"),
    (&["column-rule-inset", "row-rule-inset", "rule-inset", "column-rule-inset-start", "column-rule-inset-end", "row-rule-inset-start", "row-rule-inset-end", "rule-inset-start", "rule-inset-end", "column-rule-inset-cap", "column-rule-inset-cap-start", "column-rule-inset-cap-end", "column-rule-inset-junction", "column-rule-inset-junction-start", "column-rule-inset-junction-end", "row-rule-inset-cap", "row-rule-inset-cap-start", "row-rule-inset-cap-end", "row-rule-inset-junction", "row-rule-inset-junction-start", "row-rule-inset-junction-end", "rule-inset-cap", "rule-inset-junction"], "px, % of the gap it crosses, overlap-join", "how far a line stops short of its end (below zero: goes past it), at the edge of the panel (cap) and where lines meet (junction)"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
