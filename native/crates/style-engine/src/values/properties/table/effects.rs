//! What is done to an element's picture: opacity, mixing, transforms, filters, outlines it is cut
//! along and masks.

use crate::values::keys::wire;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::translate::boxes::compositing::{isolation, mix_blend_mode, opacity};
use crate::values::translate::boxes::filter::{backdrop_filter, filter};
use crate::values::translate::boxes::masks::{
    mask, mask_clip, mask_composite, mask_image, mask_mode, mask_origin, mask_position,
    mask_repeat, mask_size,
};
use crate::values::translate::boxes::nine_slice::{
    mask_border, mask_border_mode, mask_border_outset, mask_border_repeat, mask_border_slice,
    mask_border_source, mask_border_width,
};
use crate::values::translate::boxes::transform::{
    backface_visibility, perspective, perspective_origin, rotate, scale, transform, transform_box,
    transform_origin, transform_style, translate,
};
use crate::values::translate::shapes::basic::{clip, clip_path};

use crate::values::properties::Translator::Function;

macro_rules! written {
    ($name:literal => $translate:path, $($key:ident),+) => {
        ($name, plain(&[$(wire::$key),+], Function($translate)))
    };
}

pub(super) const ROWS: &[(&str, Property)] = &[
    written!("transform" => transform, TRANSFORM),
    written!("translate" => translate, TRANSLATE),
    written!("rotate" => rotate, ROTATE),
    written!("scale" => scale, SCALE),
    written!("transform-origin" => transform_origin, TRANSFORM_ORIGIN),
    written!("transform-box" => transform_box, TRANSFORM_BOX),
    written!("transform-style" => transform_style, TRANSFORM_STYLE),
    written!("perspective" => perspective, PERSPECTIVE),
    written!("perspective-origin" => perspective_origin, PERSPECTIVE_ORIGIN),
    written!("backface-visibility" => backface_visibility, BACKFACE_VISIBILITY),
    written!("filter" => filter, FILTER),
    written!("backdrop-filter" => backdrop_filter, BACKDROP_FILTER),
    written!("opacity" => opacity, OPACITY),
    written!("mix-blend-mode" => mix_blend_mode, MIX_BLEND_MODE),
    written!("isolation" => isolation, ISOLATION),
    written!("clip" => clip, CLIP),
    written!("clip-path" => clip_path, CLIP_PATH),
    written!(
        "mask" => mask,
        MASK_IMAGE,
        MASK_POSITION,
        MASK_SIZE,
        MASK_REPEAT,
        MASK_ORIGIN,
        MASK_CLIP,
        MASK_COMPOSITE,
        MASK_MODE,
        MASK_BORDER_SOURCE,
        MASK_BORDER_SLICE,
        MASK_BORDER_WIDTH,
        MASK_BORDER_OUTSET,
        MASK_BORDER_REPEAT,
        MASK_BORDER_MODE
    ),
    written!("mask-image" => mask_image, MASK_IMAGE),
    written!("mask-position" => mask_position, MASK_POSITION),
    written!("mask-size" => mask_size, MASK_SIZE),
    written!("mask-repeat" => mask_repeat, MASK_REPEAT),
    written!("mask-origin" => mask_origin, MASK_ORIGIN),
    written!("mask-clip" => mask_clip, MASK_CLIP),
    written!("mask-composite" => mask_composite, MASK_COMPOSITE),
    written!("mask-mode" => mask_mode, MASK_MODE),
    written!(
        "mask-border" => mask_border,
        MASK_BORDER_SOURCE,
        MASK_BORDER_SLICE,
        MASK_BORDER_WIDTH,
        MASK_BORDER_OUTSET,
        MASK_BORDER_REPEAT,
        MASK_BORDER_MODE
    ),
    written!("mask-border-source" => mask_border_source, MASK_BORDER_SOURCE),
    written!("mask-border-slice" => mask_border_slice, MASK_BORDER_SLICE),
    written!("mask-border-width" => mask_border_width, MASK_BORDER_WIDTH),
    written!("mask-border-outset" => mask_border_outset, MASK_BORDER_OUTSET),
    written!("mask-border-repeat" => mask_border_repeat, MASK_BORDER_REPEAT),
    written!("mask-border-mode" => mask_border_mode, MASK_BORDER_MODE),
];

pub(super) const DOCS: &[DocRow] = &[
    (&["transform"], "none, translate(), scale(), rotate(), skew(), matrix(), perspective() and their X, Y, Z and 3d forms", "moves, sizes and turns what is painted; the layout and clicks stay where the element is"),
    (&["translate"], "none, <x> [y] [z]", "moves what is painted"),
    (&["rotate"], "none, angle, x, y or z and an angle, three numbers and an angle", "turns what is painted, in the plane or around an axis"),
    (&["scale"], "none, <x> [y] [z]", "grows or shrinks what is painted"),
    (&["transform-origin"], "px, %, left, center, right, top, bottom, and a length for the depth", "the point a transform holds still; the center when unset"),
    (&["transform-box"], "border-box, content-box, fill-box, stroke-box, view-box", "the box the origin and the shares of a transform are measured in"),
    (&["transform-style"], "flat, preserve-3d", "whether what is inside turns with the element in one space"),
    (&["perspective"], "none, px", "how far the eye is from what is inside: nearer makes a turn steeper"),
    (&["perspective-origin"], "px, %, left, center, right, top, bottom", "the point the eye looks at"),
    (&["backface-visibility"], "visible, hidden", "whether the element shows when it is turned away"),
    (&["filter"], "none, blur(), brightness(), contrast(), drop-shadow(), grayscale(), hue-rotate(), invert(), opacity(), saturate(), sepia()", "changes the picture of the element and everything in it"),
    (&["backdrop-filter"], "the functions of filter", "changes what shows through the element: the backgrounds of the panels around it and what its panel painted before it"),
    (&["opacity"], "0 to 1, %", "fades the element and everything in it"),
    (&["mix-blend-mode"], "the modes of background-blend-mode, plus-lighter, plus-darker", "how the element mixes with the backgrounds of the panels around it and what its panel painted before it"),
    (&["isolation"], "auto, isolate", "isolate keeps what is inside from mixing with what is behind"),
    (&["clip-path"], "none, inset(), xywh(), rect(), circle(), ellipse(), polygon(), path(), shape(), a box", "the outline the element is cut along; clicks stay where the element is"),
    (&["clip"], "auto, rect(<top>, <right>, <bottom>, <left>)", "the older form of clip-path, for position: absolute alone"),
    (&["mask"], "<picture> <position> / <size> <repeat> <boxes> <composite> <mode>, ...", "pictures that say how much of the element shows"),
    (&["mask-image"], "none, url(), a gradient, ...", "the pictures, the first on top"),
    (&["mask-position"], "px, %, left, center, right, top, bottom, or a side and how far from it", "where each picture sits"),
    (&["mask-size"], "cover, contain, px, %, auto", "the size of each picture"),
    (&["mask-repeat"], "repeat, repeat-x, repeat-y, no-repeat, round, space", "how each picture tiles"),
    (&["mask-origin"], "border-box, padding-box, content-box", "the box each picture is placed in"),
    (&["mask-clip"], "border-box, padding-box, content-box, no-clip", "how far each picture reaches"),
    (&["mask-composite"], "add, subtract, intersect, exclude", "how a picture is put together with those below it"),
    (&["mask-mode"], "match-source, alpha, luminance", "whether a picture's opacity or its lightness counts"),
    (&["mask-border", "mask-border-source", "mask-border-slice", "mask-border-width", "mask-border-outset", "mask-border-repeat"], "as border-image", "a picture cut in nine that masks the element"),
    (&["mask-border-mode"], "alpha, luminance", "whether that picture's opacity or its lightness counts"),
];

const OF_THE_DRAWING: &str = "a picture's shapes are not elements a stylesheet reaches: write it on the shape inside the SVG";
const NOT_DRAWN: &str = "the IDE's own SVG renderer does not read it";

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[
    (
        &["mask-type"],
        "it styles an SVG's <mask> element, which no component is: write it inside the SVG, or use mask-mode for a mask-image",
    ),
    (
        &["cx", "cy", "r", "rx", "ry", "x", "y", "d"],
        OF_THE_DRAWING,
    ),
    (
        &["marker", "marker-start", "marker-mid", "marker-end"],
        "a marker is an element of the drawing it ends the lines of: name it with marker-start inside the SVG",
    ),
    (
        &["stop-color", "stop-opacity", "flood-color", "flood-opacity", "lighting-color", "vector-effect"],
        OF_THE_DRAWING,
    ),
    (
        &["clip-rule", "color-interpolation", "color-interpolation-filters", "shape-rendering"],
        NOT_DRAWN,
    ),
];
