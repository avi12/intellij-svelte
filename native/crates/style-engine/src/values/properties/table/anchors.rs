//! Anchor positioning.

use crate::values::keys::wire;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::Translator::Function;
use crate::values::translate::placement::anchors;

const TRY_KEYS: [&str; 2] = [wire::POSITION_TRY_ORDER, wire::POSITION_TRY];

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "anchor-name",
        plain(&[wire::ANCHOR_NAME], Function(anchors::anchor_name)),
    ),
    (
        "anchor-scope",
        plain(&[wire::ANCHOR_SCOPE], Function(anchors::anchor_scope)),
    ),
    (
        "position-anchor",
        plain(&[wire::POSITION_ANCHOR], Function(anchors::position_anchor)),
    ),
    (
        "position-area",
        plain(&[wire::POSITION_AREA], Function(anchors::position_area)),
    ),
    (
        "position-try-fallbacks",
        plain(
            &[wire::POSITION_TRY],
            Function(anchors::position_try_fallbacks),
        ),
    ),
    (
        "position-try-order",
        plain(
            &[wire::POSITION_TRY_ORDER],
            Function(anchors::position_try_order),
        ),
    ),
    (
        "position-try",
        plain(&TRY_KEYS, Function(anchors::position_try)),
    ),
    (
        "position-visibility",
        plain(
            &[wire::POSITION_VISIBILITY],
            Function(anchors::position_visibility),
        ),
    ),
];

#[rustfmt::skip]
pub(super) const DOCS: &[DocRow] = &[
    (&["anchor-name"], "none, --name (several with commas)", "names this element, so others can be placed by it"),
    (&["anchor-scope"], "none, all, --name (several with commas)", "keeps those names to the elements inside this one"),
    (&["position-anchor"], "normal, none, auto, --name", "the element a positioned one is placed by; auto is the panel a ::before or ::after is in"),
    (&["position-area"], "none, one or two sides (top, bottom, left, right, center, span-right, block-start, ...)", "the side of its anchor a positioned element goes to"),
    (&["position-try-fallbacks", "position-try"], "none, flip-block, flip-inline, flip-start, flip-x, flip-y, a side, --name of a @position-try rule (several with commas)", "what a positioned element that does not fit tries instead, in turn"),
    (&["position-try-order"], "normal, most-width, most-height, most-block-size, most-inline-size", "whether the place with the most room is tried first"),
    (&["position-visibility"], "always, anchor-valid, anchor-visible, no-overflow", "hides a positioned element whose anchor is missing or scrolled away, or that fits nowhere"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[(
    &["overlay"],
    "a popup is a window of its own here, which the IDE takes away as it closes, so nothing is kept on top while it goes: let what is inside it move before you close it",
)];
