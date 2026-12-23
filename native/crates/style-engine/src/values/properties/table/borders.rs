//! Borders, corners and outlines.

use crate::values::keys::wire;
use crate::values::properties::on;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::BORDERED;
use crate::values::properties::BORDER_COLORED;
use crate::values::translate::border;
use crate::values::translate::border_block;
use crate::values::translate::border_bottom;
use crate::values::translate::border_inline;
use crate::values::translate::border_left;
use crate::values::translate::border_right;
use crate::values::translate::border_top;
use crate::values::translate::outline;
use crate::values::translate::outline_offset;
use crate::values::translate::outline_style;

use crate::values::properties::Translator::{Color, Function, Pixels};

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "outline",
        plain(
            &[
                wire::OUTLINE_WIDTH,
                wire::OUTLINE_STYLE,
                wire::OUTLINE_COLOR,
            ],
            Function(outline),
        ),
    ),
    (
        "outline-width",
        plain(&[wire::OUTLINE_WIDTH], Pixels(wire::OUTLINE_WIDTH)),
    ),
    (
        "outline-style",
        plain(&[wire::OUTLINE_STYLE], Function(outline_style)),
    ),
    (
        "outline-color",
        plain(&[wire::OUTLINE_COLOR], Color(wire::OUTLINE_COLOR)),
    ),
    (
        "outline-offset",
        plain(&[wire::OUTLINE_OFFSET], Function(outline_offset)),
    ),
    (
        "border",
        on(
            BORDERED,
            &[wire::BORDER_WIDTH, wire::BORDER_COLOR],
            Function(border),
        ),
    ),
    (
        "border-width",
        on(BORDERED, &[wire::BORDER_WIDTH], Pixels(wire::BORDER_WIDTH)),
    ),
    (
        "border-color",
        on(
            BORDER_COLORED,
            &[wire::BORDER_COLOR],
            Color(wire::BORDER_COLOR),
        ),
    ),
    (
        "border-top",
        on(
            BORDERED,
            &[wire::BORDER_TOP_WIDTH, wire::BORDER_TOP_COLOR],
            Function(border_top),
        ),
    ),
    (
        "border-top-width",
        on(
            BORDERED,
            &[wire::BORDER_TOP_WIDTH],
            Pixels(wire::BORDER_TOP_WIDTH),
        ),
    ),
    (
        "border-top-color",
        on(
            BORDERED,
            &[wire::BORDER_TOP_COLOR],
            Color(wire::BORDER_TOP_COLOR),
        ),
    ),
    (
        "border-block-start",
        on(
            BORDERED,
            &[wire::BORDER_TOP_WIDTH, wire::BORDER_TOP_COLOR],
            Function(border_top),
        ),
    ),
    (
        "border-block-start-width",
        on(
            BORDERED,
            &[wire::BORDER_TOP_WIDTH],
            Pixels(wire::BORDER_TOP_WIDTH),
        ),
    ),
    (
        "border-block-start-color",
        on(
            BORDERED,
            &[wire::BORDER_TOP_COLOR],
            Color(wire::BORDER_TOP_COLOR),
        ),
    ),
    (
        "border-right",
        on(
            BORDERED,
            &[wire::BORDER_RIGHT_WIDTH, wire::BORDER_RIGHT_COLOR],
            Function(border_right),
        ),
    ),
    (
        "border-right-width",
        on(
            BORDERED,
            &[wire::BORDER_RIGHT_WIDTH],
            Pixels(wire::BORDER_RIGHT_WIDTH),
        ),
    ),
    (
        "border-right-color",
        on(
            BORDERED,
            &[wire::BORDER_RIGHT_COLOR],
            Color(wire::BORDER_RIGHT_COLOR),
        ),
    ),
    (
        "border-inline-end",
        on(
            BORDERED,
            &[wire::BORDER_RIGHT_WIDTH, wire::BORDER_RIGHT_COLOR],
            Function(border_right),
        ),
    ),
    (
        "border-inline-end-width",
        on(
            BORDERED,
            &[wire::BORDER_RIGHT_WIDTH],
            Pixels(wire::BORDER_RIGHT_WIDTH),
        ),
    ),
    (
        "border-inline-end-color",
        on(
            BORDERED,
            &[wire::BORDER_RIGHT_COLOR],
            Color(wire::BORDER_RIGHT_COLOR),
        ),
    ),
    (
        "border-bottom",
        on(
            BORDERED,
            &[wire::BORDER_BOTTOM_WIDTH, wire::BORDER_BOTTOM_COLOR],
            Function(border_bottom),
        ),
    ),
    (
        "border-bottom-width",
        on(
            BORDERED,
            &[wire::BORDER_BOTTOM_WIDTH],
            Pixels(wire::BORDER_BOTTOM_WIDTH),
        ),
    ),
    (
        "border-bottom-color",
        on(
            BORDERED,
            &[wire::BORDER_BOTTOM_COLOR],
            Color(wire::BORDER_BOTTOM_COLOR),
        ),
    ),
    (
        "border-block-end",
        on(
            BORDERED,
            &[wire::BORDER_BOTTOM_WIDTH, wire::BORDER_BOTTOM_COLOR],
            Function(border_bottom),
        ),
    ),
    (
        "border-block-end-width",
        on(
            BORDERED,
            &[wire::BORDER_BOTTOM_WIDTH],
            Pixels(wire::BORDER_BOTTOM_WIDTH),
        ),
    ),
    (
        "border-block-end-color",
        on(
            BORDERED,
            &[wire::BORDER_BOTTOM_COLOR],
            Color(wire::BORDER_BOTTOM_COLOR),
        ),
    ),
    (
        "border-left",
        on(
            BORDERED,
            &[wire::BORDER_LEFT_WIDTH, wire::BORDER_LEFT_COLOR],
            Function(border_left),
        ),
    ),
    (
        "border-left-width",
        on(
            BORDERED,
            &[wire::BORDER_LEFT_WIDTH],
            Pixels(wire::BORDER_LEFT_WIDTH),
        ),
    ),
    (
        "border-left-color",
        on(
            BORDERED,
            &[wire::BORDER_LEFT_COLOR],
            Color(wire::BORDER_LEFT_COLOR),
        ),
    ),
    (
        "border-inline-start",
        on(
            BORDERED,
            &[wire::BORDER_LEFT_WIDTH, wire::BORDER_LEFT_COLOR],
            Function(border_left),
        ),
    ),
    (
        "border-inline-start-width",
        on(
            BORDERED,
            &[wire::BORDER_LEFT_WIDTH],
            Pixels(wire::BORDER_LEFT_WIDTH),
        ),
    ),
    (
        "border-inline-start-color",
        on(
            BORDERED,
            &[wire::BORDER_LEFT_COLOR],
            Color(wire::BORDER_LEFT_COLOR),
        ),
    ),
    (
        "border-block",
        on(
            BORDERED,
            &[
                wire::BORDER_TOP_WIDTH,
                wire::BORDER_TOP_COLOR,
                wire::BORDER_BOTTOM_WIDTH,
                wire::BORDER_BOTTOM_COLOR,
            ],
            Function(border_block),
        ),
    ),
    (
        "border-inline",
        on(
            BORDERED,
            &[
                wire::BORDER_LEFT_WIDTH,
                wire::BORDER_LEFT_COLOR,
                wire::BORDER_RIGHT_WIDTH,
                wire::BORDER_RIGHT_COLOR,
            ],
            Function(border_inline),
        ),
    ),
    (
        "border-radius",
        on(
            BORDERED,
            &[wire::BORDER_RADIUS],
            Pixels(wire::BORDER_RADIUS),
        ),
    ),
];

pub(super) const DOCS: &[DocRow] = &[
    (
        &["outline"],
        "<width> <style> <color>, none",
        "a line around the box that takes no room",
    ),
    (&["outline-width"], "px", "the width of the outline"),
    (
        &["outline-style"],
        "none, solid, dashed, dotted",
        "how the outline is drawn",
    ),
    (
        &["outline-color"],
        "color",
        "the color of the outline; the text color when unset",
    ),
    (
        &["outline-offset"],
        "px",
        "the space between the box and its outline",
    ),
    (
        &["border"],
        "px, solid, none, color",
        "the width and color of the outline, as `1px solid #888`",
    ),
    (&["border-width"], "px", "the outline's width"),
    (
        &["border-color"],
        "color",
        "the outline's color, the line of a separator",
    ),
    (
        &[
            "border-top",
            "border-block-start",
            "border-right",
            "border-inline-end",
            "border-bottom",
            "border-block-end",
            "border-left",
            "border-inline-start",
            "border-block",
            "border-inline",
        ],
        "<width> <style> <color>, none",
        "the border of one side or one axis, drawn straight (no radius)",
    ),
    (
        &[
            "border-top-width",
            "border-block-start-width",
            "border-right-width",
            "border-inline-end-width",
            "border-bottom-width",
            "border-block-end-width",
            "border-left-width",
            "border-inline-start-width",
        ],
        "px",
        "the width of one side of the border",
    ),
    (
        &[
            "border-top-color",
            "border-block-start-color",
            "border-right-color",
            "border-inline-end-color",
            "border-bottom-color",
            "border-block-end-color",
            "border-left-color",
            "border-inline-start-color",
        ],
        "color",
        "the color of one side of the border",
    ),
    (
        &["border-radius"],
        "px",
        "the corner radius of the outline and the background",
    ),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
