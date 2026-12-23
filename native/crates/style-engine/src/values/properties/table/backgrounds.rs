//! Backgrounds and shadows.

use crate::values::keys::wire;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::translate::boxes::background::{
    background, background_attachment, background_blend_mode, background_clip, background_color,
    background_image, background_origin, background_position, background_position_x,
    background_position_y, background_repeat, background_size,
};
use crate::values::translate::boxes::shadows::box_shadow;

use crate::values::properties::Translator::Function;

macro_rules! written {
    ($name:literal => $translate:path, $($key:ident),+) => {
        ($name, plain(&[$(wire::$key),+], Function($translate)))
    };
}

pub(super) const ROWS: &[(&str, Property)] = &[
    written!("background-color" => background_color, BACKGROUND_COLOR),
    written!(
        "background" => background,
        BACKGROUND_COLOR,
        BACKGROUND_IMAGE,
        BACKGROUND_POSITION,
        BACKGROUND_POSITION_X,
        BACKGROUND_POSITION_Y,
        BACKGROUND_SIZE,
        BACKGROUND_REPEAT,
        BACKGROUND_ATTACHMENT,
        BACKGROUND_ORIGIN,
        BACKGROUND_CLIP
    ),
    written!("background-image" => background_image, BACKGROUND_IMAGE),
    written!("background-size" => background_size, BACKGROUND_SIZE),
    written!(
        "background-position" => background_position,
        BACKGROUND_POSITION,
        BACKGROUND_POSITION_X,
        BACKGROUND_POSITION_Y
    ),
    written!("background-position-x" => background_position_x, BACKGROUND_POSITION_X),
    written!("background-position-y" => background_position_y, BACKGROUND_POSITION_Y),
    written!("background-repeat" => background_repeat, BACKGROUND_REPEAT),
    written!("background-attachment" => background_attachment, BACKGROUND_ATTACHMENT),
    written!("background-origin" => background_origin, BACKGROUND_ORIGIN),
    written!("background-clip" => background_clip, BACKGROUND_CLIP),
    written!("background-blend-mode" => background_blend_mode, BACKGROUND_BLEND_MODE),
    written!("box-shadow" => box_shadow, BOX_SHADOW),
];

pub(super) const DOCS: &[DocRow] = &[
    (
        &["background-color"],
        "color",
        "the background, under the pictures",
    ),
    (
        &["background"],
        "color, picture, position / size, repeat, attachment, boxes, ...",
        "the color and the picture layers in one",
    ),
    (
        &["background-image"],
        "none, linear-gradient(), radial-gradient(), conic-gradient(), repeating-*, url(), image-set(), cross-fade(), filter()",
        "gradients and pictures behind the element, the first on top",
    ),
    (
        &["background-size"],
        "cover, contain, px, %, auto",
        "the size of each picture",
    ),
    (
        &["background-position"],
        "px, %, left, center, right, top, bottom, or a side and how far from it",
        "where each picture sits",
    ),
    (
        &["background-position-x", "background-position-y"],
        "px, %, a side, or a side and how far from it",
        "where each picture sits in one direction",
    ),
    (
        &["background-repeat"],
        "repeat, repeat-x, repeat-y, no-repeat, round, space",
        "how each picture tiles",
    ),
    (
        &["background-attachment"],
        "scroll, local, fixed",
        "whether a picture stays with its element, its content or the window it is in",
    ),
    (
        &["background-origin"],
        "border-box, padding-box, content-box",
        "the box each picture is placed in",
    ),
    (
        &["background-clip"],
        "border-box, padding-box, content-box, text, border-area",
        "how far each picture and the color reach",
    ),
    (
        &["background-blend-mode"],
        "normal, multiply, screen, overlay, darken, lighten, color-dodge, color-burn, hard-light, soft-light, difference, exclusion, hue, saturation, color, luminosity",
        "how each picture mixes with those below it and the color",
    ),
    (
        &["box-shadow"],
        "none, [inset] <x> <y> [blur] [spread] [color], ...",
        "shadows around or inside the box",
    ),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
