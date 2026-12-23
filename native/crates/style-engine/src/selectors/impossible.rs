//! The pseudo-classes and pseudo-elements that nothing in an IDE can match, and why: a selector
//! that names one is taken, warned about, and never picks anything.

type Reason = (&'static [&'static str], &'static str);

const MEDIA: &str = "no component plays sound or video";
const PAGES: &str = "an IDE prints no pages";
const SHADOW: &str = "a component has no shadow tree: Svelte scopes its styles by a class";
const ADDRESS: &str = "a tool window has no address with a #fragment to point at an element";
const VIEW_TRANSITIONS: &str =
    "there is no document to photograph for a view transition: use transition or @starting-style";
const INTEREST: &str = "no component has an interest target: use :hover, or a Tooltip";
const SCROLL_MARKERS: &str = "a native scroll pane has no scroll markers";
const TIMED: &str = "no component shows timed text such as captions";

const CLASSES: &[Reason] = &[
    (
        &["visited"],
        "an IDE keeps no history of the links that were opened: use a class",
    ),
    (
        &["autofill", "-webkit-autofill"],
        "an IDE never fills in a field by itself",
    ),
    (
        &["fullscreen", "-webkit-full-screen", "-moz-full-screen"],
        "a component cannot take the whole screen: only a window of the IDE can",
    ),
    (
        &["picture-in-picture"],
        "a component cannot float in a window of its own over other programs",
    ),
    (
        &[
            "playing",
            "paused",
            "seeking",
            "buffering",
            "stalled",
            "muted",
            "volume-locked",
        ],
        MEDIA,
    ),
    (&["current", "past", "future"], TIMED),
    (&["target", "target-within"], ADDRESS),
    (
        &["target-current", "target-before", "target-after"],
        SCROLL_MARKERS,
    ),
    (&["local-link"], ADDRESS),
    (
        &["navigation-source"],
        "opening a link navigates no document",
    ),
    (
        &["active-view-transition", "active-view-transition-type"],
        VIEW_TRANSITIONS,
    ),
    (&["interest-source", "interest-target"], INTEREST),
    (&["host", "host-context", "has-slotted"], SHADOW),
    (
        &["state"],
        "a component has no custom states: use a class or an [attribute]",
    ),
    (
        &["heading"],
        "no component is a heading: give the Label a class",
    ),
    (&["first", "left", "right", "blank"], PAGES),
    (&["xr-overlay"], "an IDE shows no mixed reality"),
];

const ELEMENTS: &[Reason] = &[
    (&["part", "slotted"], SHADOW),
    (&["cue", "cue-region"], TIMED),
    (
        &[
            "view-transition",
            "view-transition-group",
            "view-transition-group-children",
            "view-transition-image-pair",
            "view-transition-new",
            "view-transition-old",
        ],
        VIEW_TRANSITIONS,
    ),
    (&["interest-button"], INTEREST),
    (&["scroll-marker", "scroll-marker-group"], SCROLL_MARKERS),
    (
        &["file-selector-button", "-webkit-file-upload-button"],
        "no component picks files by itself: use a Button and showOpenFilePicker()",
    ),
    (&["target-text"], ADDRESS),
];

fn reason_in(rows: &[Reason], name: &str) -> Option<&'static str> {
    rows.iter()
        .find(|(names, _)| names.contains(&name))
        .map(|(_, reason)| *reason)
}

/// Why no element can match a pseudo-class (lower case), `None` for any other.
pub(super) fn class_reason(name: &str) -> Option<&'static str> {
    reason_in(CLASSES, name)
}

/// Why no component has the part a pseudo-element (lower case) names, `None` for any other.
pub(super) fn element_reason(name: &str) -> Option<&'static str> {
    reason_in(ELEMENTS, name)
}
