//! Borders, corners and outlines.

use crate::values::keys::wire;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::BORDERED;
use crate::values::properties::BORDER_COLORED;
use crate::values::properties::{on, plain};
use crate::values::translate::boxes::borders::{
    border, border_block, border_block_color, border_block_style, border_block_width,
    border_bottom, border_bottom_color, border_bottom_style, border_bottom_width, border_color,
    border_inline, border_inline_color, border_inline_style, border_inline_width, border_left,
    border_left_color, border_left_style, border_left_width, border_right, border_right_color,
    border_right_style, border_right_width, border_style, border_top, border_top_color,
    border_top_style, border_top_width, border_width,
};
use crate::values::translate::boxes::corners::{
    border_radius, bottom_left_radius, bottom_left_shape, bottom_right_radius, bottom_right_shape,
    bottom_shape, corner_shape, left_shape, right_shape, top_left_radius, top_left_shape,
    top_right_radius, top_right_shape, top_shape,
};
use crate::values::translate::boxes::nine_slice::{
    border_image, border_image_outset, border_image_repeat, border_image_slice,
    border_image_source, border_image_width,
};
use crate::values::translate::boxes::outline::{
    outline, outline_color, outline_offset, outline_style, outline_width,
};
use crate::values::translate::shapes::basic::border_shape;

use crate::values::properties::Translator::Function;

// A property of the border of the components that have a box of their own.
macro_rules! bordered {
    ($name:literal => $translate:path, $($key:ident),+) => {
        ($name, on(BORDERED, &[$(wire::$key),+], Function($translate)))
    };
}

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
        plain(&[wire::OUTLINE_WIDTH], Function(outline_width)),
    ),
    (
        "outline-style",
        plain(&[wire::OUTLINE_STYLE], Function(outline_style)),
    ),
    (
        "outline-color",
        plain(&[wire::OUTLINE_COLOR], Function(outline_color)),
    ),
    (
        "outline-offset",
        plain(&[wire::OUTLINE_OFFSET], Function(outline_offset)),
    ),
    (
        "border-color",
        on(
            BORDER_COLORED,
            &[
                wire::BORDER_COLOR,
                wire::BORDER_TOP_COLOR,
                wire::BORDER_RIGHT_COLOR,
                wire::BORDER_BOTTOM_COLOR,
                wire::BORDER_LEFT_COLOR,
            ],
            Function(border_color),
        ),
    ),
    bordered!("border" => border, BORDER_WIDTH, BORDER_STYLE, BORDER_COLOR),
    bordered!("border-width" => border_width, BORDER_WIDTH, BORDER_TOP_WIDTH, BORDER_RIGHT_WIDTH, BORDER_BOTTOM_WIDTH, BORDER_LEFT_WIDTH),
    bordered!("border-style" => border_style, BORDER_STYLE, BORDER_TOP_STYLE, BORDER_RIGHT_STYLE, BORDER_BOTTOM_STYLE, BORDER_LEFT_STYLE),
    bordered!("border-top" => border_top, BORDER_TOP_WIDTH, BORDER_TOP_STYLE, BORDER_TOP_COLOR),
    bordered!("border-top-width" => border_top_width, BORDER_TOP_WIDTH),
    bordered!("border-top-style" => border_top_style, BORDER_TOP_STYLE),
    bordered!("border-top-color" => border_top_color, BORDER_TOP_COLOR),
    bordered!("border-block-start" => border_top, BORDER_TOP_WIDTH, BORDER_TOP_STYLE, BORDER_TOP_COLOR),
    bordered!("border-block-start-width" => border_top_width, BORDER_TOP_WIDTH),
    bordered!("border-block-start-style" => border_top_style, BORDER_TOP_STYLE),
    bordered!("border-block-start-color" => border_top_color, BORDER_TOP_COLOR),
    bordered!("border-right" => border_right, BORDER_RIGHT_WIDTH, BORDER_RIGHT_STYLE, BORDER_RIGHT_COLOR),
    bordered!("border-right-width" => border_right_width, BORDER_RIGHT_WIDTH),
    bordered!("border-right-style" => border_right_style, BORDER_RIGHT_STYLE),
    bordered!("border-right-color" => border_right_color, BORDER_RIGHT_COLOR),
    bordered!("border-inline-end" => border_right, BORDER_RIGHT_WIDTH, BORDER_RIGHT_STYLE, BORDER_RIGHT_COLOR),
    bordered!("border-inline-end-width" => border_right_width, BORDER_RIGHT_WIDTH),
    bordered!("border-inline-end-style" => border_right_style, BORDER_RIGHT_STYLE),
    bordered!("border-inline-end-color" => border_right_color, BORDER_RIGHT_COLOR),
    bordered!("border-bottom" => border_bottom, BORDER_BOTTOM_WIDTH, BORDER_BOTTOM_STYLE, BORDER_BOTTOM_COLOR),
    bordered!("border-bottom-width" => border_bottom_width, BORDER_BOTTOM_WIDTH),
    bordered!("border-bottom-style" => border_bottom_style, BORDER_BOTTOM_STYLE),
    bordered!("border-bottom-color" => border_bottom_color, BORDER_BOTTOM_COLOR),
    bordered!("border-block-end" => border_bottom, BORDER_BOTTOM_WIDTH, BORDER_BOTTOM_STYLE, BORDER_BOTTOM_COLOR),
    bordered!("border-block-end-width" => border_bottom_width, BORDER_BOTTOM_WIDTH),
    bordered!("border-block-end-style" => border_bottom_style, BORDER_BOTTOM_STYLE),
    bordered!("border-block-end-color" => border_bottom_color, BORDER_BOTTOM_COLOR),
    bordered!("border-left" => border_left, BORDER_LEFT_WIDTH, BORDER_LEFT_STYLE, BORDER_LEFT_COLOR),
    bordered!("border-left-width" => border_left_width, BORDER_LEFT_WIDTH),
    bordered!("border-left-style" => border_left_style, BORDER_LEFT_STYLE),
    bordered!("border-left-color" => border_left_color, BORDER_LEFT_COLOR),
    bordered!("border-inline-start" => border_left, BORDER_LEFT_WIDTH, BORDER_LEFT_STYLE, BORDER_LEFT_COLOR),
    bordered!("border-inline-start-width" => border_left_width, BORDER_LEFT_WIDTH),
    bordered!("border-inline-start-style" => border_left_style, BORDER_LEFT_STYLE),
    bordered!("border-inline-start-color" => border_left_color, BORDER_LEFT_COLOR),
    bordered!("border-block" => border_block, BORDER_TOP_WIDTH, BORDER_TOP_STYLE, BORDER_TOP_COLOR, BORDER_BOTTOM_WIDTH, BORDER_BOTTOM_STYLE, BORDER_BOTTOM_COLOR),
    bordered!("border-block-width" => border_block_width, BORDER_TOP_WIDTH, BORDER_BOTTOM_WIDTH),
    bordered!("border-block-style" => border_block_style, BORDER_TOP_STYLE, BORDER_BOTTOM_STYLE),
    bordered!("border-block-color" => border_block_color, BORDER_TOP_COLOR, BORDER_BOTTOM_COLOR),
    bordered!("border-inline" => border_inline, BORDER_LEFT_WIDTH, BORDER_LEFT_STYLE, BORDER_LEFT_COLOR, BORDER_RIGHT_WIDTH, BORDER_RIGHT_STYLE, BORDER_RIGHT_COLOR),
    bordered!("border-inline-width" => border_inline_width, BORDER_LEFT_WIDTH, BORDER_RIGHT_WIDTH),
    bordered!("border-inline-style" => border_inline_style, BORDER_LEFT_STYLE, BORDER_RIGHT_STYLE),
    bordered!("border-inline-color" => border_inline_color, BORDER_LEFT_COLOR, BORDER_RIGHT_COLOR),
    bordered!("border-radius" => border_radius, BORDER_RADIUS, BORDER_TOP_LEFT_RADIUS, BORDER_TOP_RIGHT_RADIUS, BORDER_BOTTOM_RIGHT_RADIUS, BORDER_BOTTOM_LEFT_RADIUS),
    bordered!("border-top-left-radius" => top_left_radius, BORDER_TOP_LEFT_RADIUS),
    bordered!("border-start-start-radius" => top_left_radius, BORDER_TOP_LEFT_RADIUS),
    bordered!("border-top-right-radius" => top_right_radius, BORDER_TOP_RIGHT_RADIUS),
    bordered!("border-start-end-radius" => top_right_radius, BORDER_TOP_RIGHT_RADIUS),
    bordered!("border-bottom-right-radius" => bottom_right_radius, BORDER_BOTTOM_RIGHT_RADIUS),
    bordered!("border-end-end-radius" => bottom_right_radius, BORDER_BOTTOM_RIGHT_RADIUS),
    bordered!("border-bottom-left-radius" => bottom_left_radius, BORDER_BOTTOM_LEFT_RADIUS),
    bordered!("border-end-start-radius" => bottom_left_radius, BORDER_BOTTOM_LEFT_RADIUS),
    bordered!("corner-shape" => corner_shape, CORNER_TOP_LEFT_SHAPE, CORNER_TOP_RIGHT_SHAPE, CORNER_BOTTOM_RIGHT_SHAPE, CORNER_BOTTOM_LEFT_SHAPE),
    bordered!("corner-top-left-shape" => top_left_shape, CORNER_TOP_LEFT_SHAPE),
    bordered!("corner-start-start-shape" => top_left_shape, CORNER_TOP_LEFT_SHAPE),
    bordered!("corner-top-right-shape" => top_right_shape, CORNER_TOP_RIGHT_SHAPE),
    bordered!("corner-start-end-shape" => top_right_shape, CORNER_TOP_RIGHT_SHAPE),
    bordered!("corner-bottom-right-shape" => bottom_right_shape, CORNER_BOTTOM_RIGHT_SHAPE),
    bordered!("corner-end-end-shape" => bottom_right_shape, CORNER_BOTTOM_RIGHT_SHAPE),
    bordered!("corner-bottom-left-shape" => bottom_left_shape, CORNER_BOTTOM_LEFT_SHAPE),
    bordered!("corner-end-start-shape" => bottom_left_shape, CORNER_BOTTOM_LEFT_SHAPE),
    bordered!("corner-top-shape" => top_shape, CORNER_TOP_LEFT_SHAPE, CORNER_TOP_RIGHT_SHAPE),
    bordered!("corner-block-start-shape" => top_shape, CORNER_TOP_LEFT_SHAPE, CORNER_TOP_RIGHT_SHAPE),
    bordered!("corner-right-shape" => right_shape, CORNER_TOP_RIGHT_SHAPE, CORNER_BOTTOM_RIGHT_SHAPE),
    bordered!("corner-inline-end-shape" => right_shape, CORNER_TOP_RIGHT_SHAPE, CORNER_BOTTOM_RIGHT_SHAPE),
    bordered!("corner-bottom-shape" => bottom_shape, CORNER_BOTTOM_LEFT_SHAPE, CORNER_BOTTOM_RIGHT_SHAPE),
    bordered!("corner-block-end-shape" => bottom_shape, CORNER_BOTTOM_LEFT_SHAPE, CORNER_BOTTOM_RIGHT_SHAPE),
    bordered!("corner-left-shape" => left_shape, CORNER_TOP_LEFT_SHAPE, CORNER_BOTTOM_LEFT_SHAPE),
    bordered!("corner-inline-start-shape" => left_shape, CORNER_TOP_LEFT_SHAPE, CORNER_BOTTOM_LEFT_SHAPE),
    bordered!("border-shape" => border_shape, BORDER_SHAPE),
    bordered!("border-image" => border_image, BORDER_IMAGE_SOURCE, BORDER_IMAGE_SLICE, BORDER_IMAGE_WIDTH, BORDER_IMAGE_OUTSET, BORDER_IMAGE_REPEAT),
    bordered!("border-image-source" => border_image_source, BORDER_IMAGE_SOURCE),
    bordered!("border-image-slice" => border_image_slice, BORDER_IMAGE_SLICE),
    bordered!("border-image-width" => border_image_width, BORDER_IMAGE_WIDTH),
    bordered!("border-image-outset" => border_image_outset, BORDER_IMAGE_OUTSET),
    bordered!("border-image-repeat" => border_image_repeat, BORDER_IMAGE_REPEAT),
];

pub(super) const DOCS: &[DocRow] = &[
    (&["outline"], "<width> <style> <color>, none", "a line around the box that takes no room"),
    (&["outline-width"], "thin, medium, thick, px", "the width of the outline"),
    (&["outline-style"], "none, auto, solid, dashed, dotted, double, groove, ridge, inset, outset", "how the outline is drawn; auto is the IDE's focus ring"),
    (&["outline-color"], "color, auto", "the color of the outline; the text color when unset"),
    (&["outline-offset"], "px", "the space between the box and its outline, or how far inside it when negative"),
    (&["border"], "<width> <style> <color>, none", "the border of every side, as `1px solid #888`"),
    (&["border-width"], "one to four of thin, medium, thick, px", "the width of each side"),
    (&["border-style"], "one to four of none, hidden, solid, dashed, dotted, double, groove, ridge, inset, outset", "how each side is drawn; a width alone draws a solid line"),
    (&["border-color"], "one to four colors", "the color of each side, the line of a separator"),
    (&["border-top", "border-block-start", "border-right", "border-inline-end", "border-bottom", "border-block-end", "border-left", "border-inline-start", "border-block", "border-inline"], "<width> <style> <color>, none", "the border of one side or one axis"),
    (&["border-top-width", "border-block-start-width", "border-right-width", "border-inline-end-width", "border-bottom-width", "border-block-end-width", "border-left-width", "border-inline-start-width", "border-block-width", "border-inline-width"], "thin, medium, thick, px", "the width of one side, or of both sides of an axis"),
    (&["border-top-style", "border-block-start-style", "border-right-style", "border-inline-end-style", "border-bottom-style", "border-block-end-style", "border-left-style", "border-inline-start-style", "border-block-style", "border-inline-style"], "none, hidden, solid, dashed, dotted, double, groove, ridge, inset, outset", "how one side is drawn, or both sides of an axis"),
    (&["border-top-color", "border-block-start-color", "border-right-color", "border-inline-end-color", "border-bottom-color", "border-block-end-color", "border-left-color", "border-inline-start-color", "border-block-color", "border-inline-color"], "color", "the color of one side, or of both sides of an axis"),
    (&["border-radius"], "one to four of px, %, and after a / those of the other direction", "how far the corners are cut"),
    (&["border-top-left-radius", "border-start-start-radius", "border-top-right-radius", "border-start-end-radius", "border-bottom-right-radius", "border-end-end-radius", "border-bottom-left-radius", "border-end-start-radius"], "one or two of px, %", "how far one corner is cut"),
    (&["corner-shape"], "one to four of round, squircle, bevel, scoop, notch, square, superellipse()", "the curve the corners are cut along"),
    (&["corner-top-left-shape", "corner-start-start-shape", "corner-top-right-shape", "corner-start-end-shape", "corner-bottom-right-shape", "corner-end-end-shape", "corner-bottom-left-shape", "corner-end-start-shape", "corner-top-shape", "corner-block-start-shape", "corner-right-shape", "corner-inline-end-shape", "corner-bottom-shape", "corner-block-end-shape", "corner-left-shape", "corner-inline-start-shape"], "round, squircle, bevel, scoop, notch, square, superellipse()", "the curve of one corner, or of both corners of an edge"),
    (&["border-shape"], "none, one or two of inset(), xywh(), rect(), circle(), ellipse(), polygon(), path(), shape()", "the outline the border follows, or the two it fills the space between"),
    (&["border-image"], "<picture> <slice> / <width> / <outset> <repeat>", "a picture cut in nine and drawn in place of the border"),
    (&["border-image-source"], "none, url(), a gradient", "the picture"),
    (&["border-image-slice"], "one to four numbers or %, fill", "where the picture is cut"),
    (&["border-image-width"], "one to four of a number, px, %, auto", "how wide its edges are drawn"),
    (&["border-image-outset"], "one to four numbers or px", "how far beyond the box it reaches"),
    (&["border-image-repeat"], "one or two of stretch, repeat, round, space", "how its edges fill their sides"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[(
    &["box-decoration-break"],
    "a component's box is always whole: nothing here breaks one across lines, columns or pages",
)];
