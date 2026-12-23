//! What is done to an element's picture: opacity, transforms and filters.

use crate::values::keys::wire;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::translate::filter;
use crate::values::translate::opacity;
use crate::values::translate::rotate;
use crate::values::translate::scale;
use crate::values::translate::transform;
use crate::values::translate::transform_origin;
use crate::values::translate::translate;

use crate::values::properties::Translator::Function;

pub(super) const ROWS: &[(&str, Property)] = &[
    ("transform", plain(&[wire::TRANSFORM], Function(transform))),
    ("translate", plain(&[wire::TRANSLATE], Function(translate))),
    ("rotate", plain(&[wire::ROTATE], Function(rotate))),
    ("scale", plain(&[wire::SCALE], Function(scale))),
    (
        "transform-origin",
        plain(&[wire::TRANSFORM_ORIGIN], Function(transform_origin)),
    ),
    ("filter", plain(&[wire::FILTER], Function(filter))),
    ("opacity", plain(&[wire::OPACITY], Function(opacity))),
];

pub(super) const DOCS: &[DocRow] = &[
    (&["transform"], "none, translate(), scale(), rotate(), skew(), matrix()", "moves, sizes and turns what is painted; the layout and clicks stay where the element is"),
    (&["translate"], "none, <x> [y]", "moves what is painted"),
    (&["rotate"], "none, angle", "turns what is painted"),
    (&["scale"], "none, <x> [y]", "grows or shrinks what is painted"),
    (&["transform-origin"], "px, %, left, center, right, top, bottom", "the point a transform holds still; the center when unset"),
    (&["filter"], "none, blur(), brightness(), contrast(), drop-shadow(), grayscale(), hue-rotate(), invert(), opacity(), saturate(), sepia()", "changes the picture of the element and everything in it"),
    (&["opacity"], "0 to 1, %", "fades the element and everything in it"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[
    (
        &["backdrop-filter"],
        "Swing paints straight to the window, so what is behind an element cannot be read back and filtered",
    ),
    (
        &["mix-blend-mode"],
        "Swing only composites one picture over another, it has no blend modes",
    ),
    (
        &["perspective", "transform-style", "backface-visibility"],
        "an IDE paints in two dimensions",
    ),
];
