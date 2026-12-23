//! The pointer, the caret, scroll bars and native marks.

use crate::values::keys::wire;
use crate::values::properties::inherited;
use crate::values::properties::on;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::SCROLLING;
use crate::values::properties::TEXT_INPUTS;
use crate::values::translate::cursor;
use crate::values::translate::scrollbar_color;
use crate::values::translate::SCROLLBAR_WIDTHS;

use crate::values::properties::Translator::{Color, Function, Keyword};

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "accent-color",
        on(
            &["progress-bar", "check-box", "combo-box"],
            &[wire::ACCENT_COLOR],
            Color(wire::ACCENT_COLOR),
        ),
    ),
    (
        "caret-color",
        on(TEXT_INPUTS, &[wire::CARET_COLOR], Color(wire::CARET_COLOR)),
    ),
    (
        "scrollbar-color",
        on(
            SCROLLING,
            &[wire::SCROLLBAR_THUMB, wire::SCROLLBAR_TRACK],
            Function(scrollbar_color),
        ),
    ),
    (
        "scrollbar-width",
        on(
            SCROLLING,
            &[wire::SCROLLBAR_WIDTH],
            Keyword(SCROLLBAR_WIDTHS, wire::SCROLLBAR_WIDTH),
        ),
    ),
    ("cursor", inherited(&[wire::CURSOR], Function(cursor))),
];

pub(super) const DOCS: &[DocRow] = &[
    (&["accent-color"], "color", "the fill of a progress bar, the mark of a check box, the selected row of a combo box"),
    (&["caret-color"], "color", "the text cursor of a text input"),
    (&["scrollbar-color"], "auto, color", "the thumb and the track of the scroll bars, as `<thumb> <track>`"),
    (&["scrollbar-width"], "auto, thin, none", "thin makes the scroll bars narrow, none hides them"),
    (&["cursor"], "auto, default, pointer, text, wait, progress, not-allowed, crosshair, move, grab, grabbing, inherit", "the mouse cursor over the component (auto is the cursor of its kind: an arrow, a hand over a link)"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
