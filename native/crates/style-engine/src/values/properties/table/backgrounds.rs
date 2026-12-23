//! Backgrounds and shadows.

use crate::values::keys::wire;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::translate::background;
use crate::values::translate::background_image;
use crate::values::translate::background_position;
use crate::values::translate::background_repeat;
use crate::values::translate::background_size;
use crate::values::translate::box_shadow;

use crate::values::properties::Translator::{Color, Function};

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "background-color",
        plain(&[wire::BACKGROUND_COLOR], Color(wire::BACKGROUND_COLOR)),
    ),
    (
        "background",
        plain(
            &[
                wire::BACKGROUND_COLOR,
                wire::BACKGROUND_IMAGE,
                wire::BACKGROUND_POSITION,
                wire::BACKGROUND_SIZE,
                wire::BACKGROUND_REPEAT,
            ],
            Function(background),
        ),
    ),
    (
        "background-image",
        plain(&[wire::BACKGROUND_IMAGE], Function(background_image)),
    ),
    (
        "background-size",
        plain(&[wire::BACKGROUND_SIZE], Function(background_size)),
    ),
    (
        "background-position",
        plain(&[wire::BACKGROUND_POSITION], Function(background_position)),
    ),
    (
        "background-repeat",
        plain(&[wire::BACKGROUND_REPEAT], Function(background_repeat)),
    ),
    (
        "box-shadow",
        plain(&[wire::BOX_SHADOW], Function(box_shadow)),
    ),
];

pub(super) const DOCS: &[DocRow] = &[
    (
        &["background-color"],
        "color",
        "the background, painted opaque",
    ),
    (
        &["background"],
        "color, image, position / size, repeat, ...",
        "the color and the picture layers in one",
    ),
    (
        &["background-image"],
        "none, linear-gradient(), radial-gradient(), conic-gradient(), repeating-*, url()",
        "gradients and pictures behind the element, the first on top",
    ),
    (
        &["background-size"],
        "cover, contain, px, %, auto",
        "the size of each picture",
    ),
    (
        &["background-position"],
        "px, %, left, center, right, top, bottom",
        "where each picture sits",
    ),
    (
        &["background-repeat"],
        "repeat, repeat-x, repeat-y, no-repeat",
        "how each picture tiles",
    ),
    (
        &["box-shadow"],
        "none, [inset] <x> <y> [blur] [spread] [color], ...",
        "shadows around or inside the box",
    ),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
