//! How a picture fits its component, and how an SVG is painted.

use crate::values::keys::wire;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::{inherited, on};
use crate::values::translate::boxes::pictures::{
    fill, fill_opacity, fill_rule, image_orientation, image_rendering, object_fit, object_position,
    object_view_box, paint_order, stroke, stroke_dasharray, stroke_dashoffset, stroke_linecap,
    stroke_linejoin, stroke_miterlimit, stroke_opacity, stroke_width,
};

use crate::values::properties::Translator::Function;

/// The components that show a picture fitted into their box.
const PICTURES: &[&str] = &["svg-image"];

macro_rules! drawn {
    ($name:literal => $translate:path, $key:ident) => {
        ($name, inherited(&[wire::$key], Function($translate)))
    };
}

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "object-fit",
        on(PICTURES, &[wire::OBJECT_FIT], Function(object_fit)),
    ),
    (
        "object-position",
        on(
            PICTURES,
            &[wire::OBJECT_POSITION],
            Function(object_position),
        ),
    ),
    (
        "object-view-box",
        on(
            PICTURES,
            &[wire::OBJECT_VIEW_BOX],
            Function(object_view_box),
        ),
    ),
    drawn!("image-rendering" => image_rendering, IMAGE_RENDERING),
    drawn!("image-orientation" => image_orientation, IMAGE_ORIENTATION),
    drawn!("fill" => fill, FILL),
    drawn!("fill-opacity" => fill_opacity, FILL_OPACITY),
    drawn!("fill-rule" => fill_rule, FILL_RULE),
    drawn!("stroke" => stroke, STROKE),
    drawn!("stroke-color" => stroke, STROKE),
    drawn!("stroke-opacity" => stroke_opacity, STROKE_OPACITY),
    drawn!("stroke-width" => stroke_width, STROKE_WIDTH),
    drawn!("stroke-linecap" => stroke_linecap, STROKE_LINECAP),
    drawn!("stroke-linejoin" => stroke_linejoin, STROKE_LINEJOIN),
    drawn!("stroke-miterlimit" => stroke_miterlimit, STROKE_MITERLIMIT),
    drawn!("stroke-dasharray" => stroke_dasharray, STROKE_DASHARRAY),
    drawn!("stroke-dashoffset" => stroke_dashoffset, STROKE_DASHOFFSET),
    drawn!("paint-order" => paint_order, PAINT_ORDER),
];

pub(super) const DOCS: &[DocRow] = &[
    (
        &["object-fit"],
        "fill, contain, cover, none, scale-down",
        "how an SvgImage fills its box",
    ),
    (
        &["object-position"],
        "px, %, left, center, right, top, bottom, or a side and how far from it",
        "where in its box the picture sits",
    ),
    (
        &["object-view-box"],
        "none, inset(), xywh(), rect()",
        "the part of the picture that is shown",
    ),
    (
        &["image-rendering"],
        "auto, smooth, crisp-edges, pixelated",
        "whether an enlarged picture is smoothed or shows its pixels",
    ),
    (
        &["image-orientation"],
        "from-image, none",
        "whether a photo is turned as the camera noted",
    ),
    (
        &["fill", "stroke", "stroke-color"],
        "none, color",
        "the color inside the shapes of an SvgImage, and of their lines, where the SVG does not say",
    ),
    (
        &["fill-opacity", "stroke-opacity"],
        "0 to 1, %",
        "how much of each shows",
    ),
    (
        &["fill-rule"],
        "nonzero, evenodd",
        "what of a shape that crosses itself is inside",
    ),
    (
        &["stroke-width", "stroke-dashoffset"],
        "number, px, %",
        "the width of the lines, and where in their dashes they begin",
    ),
    (
        &["stroke-linecap"],
        "butt, round, square",
        "how a line ends",
    ),
    (
        &["stroke-linejoin"],
        "miter, round, bevel",
        "how two lines meet",
    ),
    (
        &["stroke-miterlimit"],
        "number of 1 or more",
        "how long the point of a sharp corner may be",
    ),
    (
        &["stroke-dasharray"],
        "none, numbers, px, %",
        "the lengths of the dashes and the gaps",
    ),
    (
        &["paint-order"],
        "normal, fill, stroke, markers",
        "which of the two is painted first",
    ),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
