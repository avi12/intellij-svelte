//! The pointer, the caret, scrolling, scroll bars and native marks.

use crate::values::keys::wire;
use crate::values::properties::inherited;
use crate::values::properties::on;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::SCROLLING;
use crate::values::properties::TEXT_INPUTS;
use crate::values::translate::interaction::controls::{
    appearance, auto_color, caret, caret_animation, caret_shape, color_scheme, dynamic_range_limit,
    frame_sizing, interest_delay, interest_delay_of, pointer_events, resize, speak_as, unseen,
    IME_MODES, INTERACTIVITIES, USER_SELECTS, WINDOW_DRAGS,
};
use crate::values::translate::interaction::cursor::cursor;
use crate::values::translate::interaction::scroll::{
    overscroll, scroll_margin, scroll_padding, scroll_snap_align, scroll_snap_type,
    scrollbar_color, scrollbar_gutter, touch_action, AUTO_OR_NONE, INITIAL_TARGETS,
    SCROLLBAR_WIDTHS, SCROLL_BEHAVIORS, SCROLL_MARGIN, SCROLL_PADDING, SNAP_STOPS,
};

use crate::values::properties::Translator::{Function, Keyword};

/// What has a corner of its own to drag.
const RESIZABLE: &[&str] = &["panel", "scroll-pane", "text-area", "list", "tree", "table"];

const PRINTED: &[&str] = &["economy", "exact"];

const FORCED: &[&str] = &["auto", "none", "preserve-parent-color"];

const CARET: &[&str] = &[wire::CARET_COLOR, wire::CARET_ANIMATION, wire::CARET_SHAPE];

const INTEREST_DELAYS: &[&str] = &[wire::INTEREST_DELAY_START, wire::INTEREST_DELAY_END];

macro_rules! margin {
    ($($key:ident),+) => {
        plain(
            &[$(wire::$key),+],
            Function(|value| scroll_margin(&[$(wire::$key),+], value)),
        )
    };
}

macro_rules! padding {
    ($($key:ident),+) => {
        on(
            SCROLLING,
            &[$(wire::$key),+],
            Function(|value| scroll_padding(&[$(wire::$key),+], value)),
        )
    };
}

macro_rules! overscroll {
    ($($key:ident),+) => {
        on(
            SCROLLING,
            &[$(wire::$key),+],
            Function(|value| overscroll(&[$(wire::$key),+], value)),
        )
    };
}

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "accent-color",
        inherited(
            &[wire::ACCENT_COLOR],
            Function(|value| auto_color(wire::ACCENT_COLOR, value)),
        ),
    ),
    (
        "appearance",
        plain(&[wire::APPEARANCE], Function(appearance)),
    ),
    ("caret", inherited(CARET, Function(caret))),
    (
        "caret-color",
        inherited(
            &[wire::CARET_COLOR],
            Function(|value| auto_color(wire::CARET_COLOR, value)),
        ),
    ),
    (
        "caret-animation",
        inherited(&[wire::CARET_ANIMATION], Function(caret_animation)),
    ),
    (
        "caret-shape",
        inherited(&[wire::CARET_SHAPE], Function(caret_shape)),
    ),
    (
        "color-scheme",
        inherited(&[wire::COLOR_SCHEME], Function(color_scheme)),
    ),
    ("cursor", inherited(&[wire::CURSOR], Function(cursor))),
    (
        "pointer-events",
        inherited(&[wire::POINTER_EVENTS], Function(pointer_events)),
    ),
    (
        "user-select",
        inherited(
            &[wire::USER_SELECT],
            Keyword(USER_SELECTS, wire::USER_SELECT),
        ),
    ),
    (
        "interactivity",
        inherited(
            &[wire::INTERACTIVITY],
            Keyword(INTERACTIVITIES, wire::INTERACTIVITY),
        ),
    ),
    (
        "touch-action",
        plain(&[wire::TOUCH_ACTION], Function(touch_action)),
    ),
    ("resize", on(RESIZABLE, &[wire::RESIZE], Function(resize))),
    (
        "window-drag",
        plain(
            &[wire::WINDOW_DRAG],
            Keyword(WINDOW_DRAGS, wire::WINDOW_DRAG),
        ),
    ),
    (
        "frame-sizing",
        on(&["web-view"], &[wire::FRAME_SIZING], Function(frame_sizing)),
    ),
    (
        "ime-mode",
        on(
            TEXT_INPUTS,
            &[wire::IME_MODE],
            Keyword(IME_MODES, wire::IME_MODE),
        ),
    ),
    ("speak-as", inherited(&[wire::SPEAK_AS], Function(speak_as))),
    (
        "interest-delay",
        plain(INTEREST_DELAYS, Function(interest_delay)),
    ),
    (
        "interest-delay-start",
        plain(
            &[wire::INTEREST_DELAY_START],
            Function(|value| interest_delay_of(wire::INTEREST_DELAY_START, value)),
        ),
    ),
    (
        "interest-delay-end",
        plain(
            &[wire::INTEREST_DELAY_END],
            Function(|value| interest_delay_of(wire::INTEREST_DELAY_END, value)),
        ),
    ),
    (
        "scrollbar-color",
        inherited(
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
    (
        "scrollbar-gutter",
        on(
            SCROLLING,
            &[wire::SCROLLBAR_GUTTER],
            Function(scrollbar_gutter),
        ),
    ),
    (
        "scroll-behavior",
        on(
            SCROLLING,
            &[wire::SCROLL_BEHAVIOR],
            Keyword(SCROLL_BEHAVIORS, wire::SCROLL_BEHAVIOR),
        ),
    ),
    (
        "scroll-axis-lock",
        on(
            SCROLLING,
            &[wire::SCROLL_AXIS_LOCK],
            Keyword(AUTO_OR_NONE, wire::SCROLL_AXIS_LOCK),
        ),
    ),
    (
        "overscroll-behavior",
        overscroll!(OVERSCROLL_X, OVERSCROLL_Y),
    ),
    ("overscroll-behavior-x", overscroll!(OVERSCROLL_X)),
    ("overscroll-behavior-inline", overscroll!(OVERSCROLL_X)),
    ("overscroll-behavior-y", overscroll!(OVERSCROLL_Y)),
    ("overscroll-behavior-block", overscroll!(OVERSCROLL_Y)),
    (
        "overflow-anchor",
        plain(
            &[wire::OVERFLOW_ANCHOR],
            Keyword(AUTO_OR_NONE, wire::OVERFLOW_ANCHOR),
        ),
    ),
    (
        "scroll-initial-target",
        plain(
            &[wire::SCROLL_INITIAL_TARGET],
            Keyword(INITIAL_TARGETS, wire::SCROLL_INITIAL_TARGET),
        ),
    ),
    (
        "scroll-snap-type",
        on(
            &["scroll-pane", "panel"],
            &[wire::SCROLL_SNAP_TYPE],
            Function(scroll_snap_type),
        ),
    ),
    (
        "scroll-snap-align",
        plain(&[wire::SCROLL_SNAP_ALIGN], Function(scroll_snap_align)),
    ),
    (
        "scroll-snap-stop",
        plain(
            &[wire::SCROLL_SNAP_STOP],
            Keyword(SNAP_STOPS, wire::SCROLL_SNAP_STOP),
        ),
    ),
    (
        "scroll-margin",
        plain(
            &SCROLL_MARGIN,
            Function(|value| scroll_margin(&SCROLL_MARGIN, value)),
        ),
    ),
    ("scroll-margin-top", margin!(SCROLL_MARGIN_TOP)),
    ("scroll-margin-right", margin!(SCROLL_MARGIN_RIGHT)),
    ("scroll-margin-bottom", margin!(SCROLL_MARGIN_BOTTOM)),
    ("scroll-margin-left", margin!(SCROLL_MARGIN_LEFT)),
    ("scroll-margin-block-start", margin!(SCROLL_MARGIN_TOP)),
    ("scroll-margin-block-end", margin!(SCROLL_MARGIN_BOTTOM)),
    ("scroll-margin-inline-start", margin!(SCROLL_MARGIN_LEFT)),
    ("scroll-margin-inline-end", margin!(SCROLL_MARGIN_RIGHT)),
    (
        "scroll-margin-block",
        margin!(SCROLL_MARGIN_TOP, SCROLL_MARGIN_BOTTOM),
    ),
    (
        "scroll-margin-inline",
        margin!(SCROLL_MARGIN_LEFT, SCROLL_MARGIN_RIGHT),
    ),
    (
        "scroll-padding",
        on(
            SCROLLING,
            &SCROLL_PADDING,
            Function(|value| scroll_padding(&SCROLL_PADDING, value)),
        ),
    ),
    ("scroll-padding-top", padding!(SCROLL_PADDING_TOP)),
    ("scroll-padding-right", padding!(SCROLL_PADDING_RIGHT)),
    ("scroll-padding-bottom", padding!(SCROLL_PADDING_BOTTOM)),
    ("scroll-padding-left", padding!(SCROLL_PADDING_LEFT)),
    ("scroll-padding-block-start", padding!(SCROLL_PADDING_TOP)),
    ("scroll-padding-block-end", padding!(SCROLL_PADDING_BOTTOM)),
    ("scroll-padding-inline-start", padding!(SCROLL_PADDING_LEFT)),
    ("scroll-padding-inline-end", padding!(SCROLL_PADDING_RIGHT)),
    (
        "scroll-padding-block",
        padding!(SCROLL_PADDING_TOP, SCROLL_PADDING_BOTTOM),
    ),
    (
        "scroll-padding-inline",
        padding!(SCROLL_PADDING_LEFT, SCROLL_PADDING_RIGHT),
    ),
    (
        "print-color-adjust",
        inherited(&[], Function(|value| unseen(PRINTED, value))),
    ),
    (
        "color-adjust",
        inherited(&[], Function(|value| unseen(PRINTED, value))),
    ),
    (
        "dynamic-range-limit",
        inherited(&[], Function(dynamic_range_limit)),
    ),
    (
        "forced-color-adjust",
        inherited(&[], Function(|value| unseen(FORCED, value))),
    ),
];

pub(super) const DOCS: &[DocRow] = &[
    (&["accent-color"], "auto, color", "the fill of a progress bar, the mark of a check box and a radio, the filled part of a slider, the selected row of a combo box"),
    (&["appearance"], "auto, none, base-select", "none takes the native look off a button, an input, a check box, a radio, a combo box or a progress bar, so only the stylesheet draws it; base-select does too and keeps the arrow of a combo box"),
    (&["caret-color"], "auto, color", "the text cursor of a text input"),
    (&["caret-shape"], "auto, bar, block, underscore", "the shape of the text cursor"),
    (&["caret-animation"], "auto, manual", "manual keeps the text cursor from blinking"),
    (&["caret"], "auto, color, bar, block, underscore, manual", "the color, the shape and the blinking of the text cursor at once"),
    (&["color-scheme"], "normal, light, dark, only", "which side of light-dark() the element and what is in it take, and which colors its controls have, whatever theme the IDE has; light dark follows the IDE, as normal does"),
    (&["cursor"], "auto, default, none, context-menu, help, pointer, progress, wait, cell, crosshair, text, vertical-text, alias, copy, move, no-drop, not-allowed, grab, grabbing, all-scroll, col-resize, row-resize, n-resize, e-resize, s-resize, w-resize, ne-resize, nw-resize, se-resize, sw-resize, ew-resize, ns-resize, nesw-resize, nwse-resize, zoom-in, zoom-out, url(), inherit", "the mouse cursor over the component (auto is the cursor of its kind: an arrow, a hand over a link); url() takes a picture and the point of it that clicks, with keywords after it to fall back to"),
    (&["pointer-events"], "auto, none", "none lets clicks, hovering and the wheel through to what is under the element; the values for SVG shapes mean auto here"),
    (&["user-select"], "auto, text, none, all", "text lets the user select a label's text and copy it, all selects it whole with one click; auto is the IDE's way: inputs and HTML can be selected, labels cannot"),
    (&["interactivity"], "auto, inert", "inert keeps the pointer and the keyboard off the element and everything in it"),
    (&["touch-action"], "auto, none, manipulation, pan-x, pan-y, pan-left, pan-right, pan-up, pan-down, pinch-zoom", "the ways a finger on a touch screen may scroll from the element"),
    (&["resize"], "none, both, horizontal, vertical, inline, block", "lets the user drag the bottom right corner of the element to size it"),
    (&["window-drag"], "none, move", "move lets the user drag the dialog, popup or window by the element"),
    (&["frame-sizing"], "auto, content-height, content-width, content-block-size, content-inline-size", "makes a web view as tall or as wide as the page in it"),
    (&["ime-mode"], "auto, normal, active, inactive, disabled", "whether the input method for languages such as Japanese is on when the input gets the keyboard"),
    (&["speak-as"], "normal, spell-out, digits, literal-punctuation, no-punctuation", "how a screen reader says the text: letter by letter, digit by digit, with or without its punctuation"),
    (&["interest-delay-start", "interest-delay-end"], "normal, ms or s", "how long the pointer rests before the tooltip shows, and how long it stays after the pointer left"),
    (&["interest-delay"], "normal, ms or s (one or two)", "the two delays of a tooltip at once"),
    (&["scrollbar-color"], "auto, color", "the thumb and the track of the scroll bars, as `<thumb> <track>`"),
    (&["scrollbar-width"], "auto, thin, none", "thin makes the scroll bars narrow, none hides them"),
    (&["scrollbar-gutter"], "auto, stable, both-edges", "stable keeps the room of the scroll bar free while nothing scrolls; stable both-edges leaves as much on the other side"),
    (&["scroll-behavior"], "auto, smooth", "smooth glides to where scrollTo() and a snap go"),
    (&["scroll-axis-lock"], "auto, none", "none lets a touchpad scroll down and across at the same time"),
    (&["overscroll-behavior", "overscroll-behavior-x", "overscroll-behavior-y", "overscroll-behavior-inline", "overscroll-behavior-block"], "auto, contain, none", "contain and none keep the wheel from scrolling what is around once the end is reached"),
    (&["overflow-anchor"], "auto, none", "auto keeps what the user looks at in place when something above it grows; none leaves an element out of that, or a whole scroll pane"),
    (&["scroll-initial-target"], "none, nearest", "nearest opens the scroll pane at this element"),
    (&["scroll-snap-type"], "none, x, y, inline, block, both, mandatory, proximity", "scrolling comes to rest at the elements that have a scroll-snap-align: always, or when one is near"),
    (&["scroll-snap-align"], "none, start, center, end", "which edge of the element comes to rest at that edge of the scroll pane, down and then across"),
    (&["scroll-snap-stop"], "normal, always", "always stops at this element however hard the user scrolls"),
    (&["scroll-margin", "scroll-margin-top", "scroll-margin-right", "scroll-margin-bottom", "scroll-margin-left", "scroll-margin-block", "scroll-margin-inline", "scroll-margin-block-start", "scroll-margin-block-end", "scroll-margin-inline-start", "scroll-margin-inline-end"], "px (may be negative)", "the room kept around the element when it is scrolled to: by a snap, by the keyboard focus or as the initial target"),
    (&["scroll-padding", "scroll-padding-top", "scroll-padding-right", "scroll-padding-bottom", "scroll-padding-left", "scroll-padding-block", "scroll-padding-inline", "scroll-padding-block-start", "scroll-padding-block-end", "scroll-padding-inline-start", "scroll-padding-inline-end"], "auto, px, %", "the room at the edges of the scroll pane that an element scrolled to stays out of"),
    (&["print-color-adjust", "color-adjust"], "economy, exact", "nothing to see: a screen always shows the colors you wrote, and an IDE prints no page"),
    (&["forced-color-adjust"], "auto, none, preserve-parent-color", "nothing to see: the IDE never puts its own colors in place of yours, whatever theme it has"),
    (&["dynamic-range-limit"], "standard, no-limit, constrained", "nothing to see: an IDE draws in the standard range, so no picture is ever brighter than the limit"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[(
    &["scroll-target-group"],
    "it makes a group of links that name a place in the page, and a link here runs your code instead: call scrollTo() of the scroll pane from its onclick",
)];
