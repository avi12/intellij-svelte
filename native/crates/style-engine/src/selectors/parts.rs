//! The parts of a component a stylesheet can reach with a pseudo-element, and the states only the
//! host knows: the one place that says which exist; `src/protocol/names/parts.ts` mirrors the names.

use std::borrow::Cow;

use serde::{Deserialize, Serialize};

use crate::values::keys::wire;

/// One styleable part of a component; the keys of the `parts` object of the `style` attribute.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Part {
    /// `::placeholder`.
    Placeholder,
    /// `::selection`.
    Selection,
    /// `::-webkit-progress-bar`.
    Track,
    /// `::-webkit-progress-value` and `::-moz-progress-bar`.
    Fill,
    /// `::-intellij-tooltip`.
    Tooltip,
    /// `::before` (or `:before`): generated content ahead of what the element holds.
    Before,
    /// `::after` (or `:after`).
    After,
    /// `::backdrop`: what is laid over the window behind an open dialog or popup.
    Backdrop,
    /// `::checkmark`: the tick of a check box.
    Checkmark,
    /// `::picker(select)`: the list a combo box opens.
    Picker,
    /// `::picker-icon`: the arrow of a combo box.
    PickerIcon,
}

/// The pseudo-element each part is written as, in the order the error names them.
pub(crate) const PSEUDO_ELEMENTS: [(&str, Part); 12] = [
    ("placeholder", Part::Placeholder),
    ("selection", Part::Selection),
    ("-webkit-progress-bar", Part::Track),
    ("-webkit-progress-value", Part::Fill),
    ("-moz-progress-bar", Part::Fill),
    ("-intellij-tooltip", Part::Tooltip),
    ("before", Part::Before),
    ("after", Part::After),
    ("backdrop", Part::Backdrop),
    ("checkmark", Part::Checkmark),
    ("picker(select)", Part::Picker),
    ("picker-icon", Part::PickerIcon),
];

/// The part a pseudo-element (lower case) names; `argument` is what its parentheses hold.
pub(crate) fn part_named(name: &str, argument: &str) -> Option<Part> {
    let written = if argument.is_empty() {
        Cow::Borrowed(name)
    } else {
        Cow::Owned(format!("{name}({argument})"))
    };
    PSEUDO_ELEMENTS
        .iter()
        .find(|(known, _)| *known == written)
        .map(|(_, part)| *part)
}

/// A panel, which gets generated content as a box of its own, and the components whose shown text
/// it is added to.
const GENERATING: &[&str] = &["panel", "label", "link", "button", "check-box", "radio"];
const PANEL: &str = "panel";
const TEXT_CONTENT_KEYS: &[&str] = &[wire::CONTENT];
/// What the generated box of a panel reads: what a label does.
const GENERATED_BOX_KEYS: &[&str] = &[
    wire::CONTENT,
    wire::DISPLAY,
    wire::COLOR,
    wire::BACKGROUND_COLOR,
    wire::FONT_WEIGHT,
    wire::FONT_SIZE,
    wire::FONT_STYLE,
    wire::FONT_FAMILY,
    wire::LETTER_SPACING,
    wire::TEXT_DECORATION,
    wire::TEXT_TRANSFORM,
    wire::TEXT_ALIGN,
    wire::WIDTH,
    wire::HEIGHT,
    wire::MIN_WIDTH,
    wire::MIN_HEIGHT,
    wire::MAX_WIDTH,
    wire::MARGIN_TOP,
    wire::MARGIN_RIGHT,
    wire::MARGIN_BOTTOM,
    wire::MARGIN_LEFT,
    wire::BORDER_WIDTH,
    wire::BORDER_COLOR,
    wire::BORDER_RADIUS,
    wire::OPACITY,
    wire::BOX_SHADOW,
    wire::ALIGN_SELF,
    wire::FLEX_GROW,
    wire::FLEX_SHRINK,
];

const TEXT_INPUTS: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
];
const SELECTABLE: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
    "list",
    "table",
];
const PROGRESS: &[&str] = &["progress-bar"];
/// Every tag of the protocol (`src/protocol/names/tag.ts`), in its order.
const TAGS: &[&str] = &[
    "panel",
    "reveal",
    "label",
    "link",
    "button",
    "text-field",
    "password-field",
    "number-field",
    "slider",
    "text-area",
    "check-box",
    "switch",
    "combo-box",
    "list",
    "scroll-pane",
    "splitter",
    "tabs",
    "tab",
    "separator",
    "web-view",
    "progress-bar",
    "spinner",
    "html-pane",
    "svg-image",
    "popup",
    "tooltip",
    "cell",
    "tree",
    "table",
    "dialog",
    "search-field",
    "radio",
    "toolbar",
];

impl Part {
    /// The key of the part in the `parts` object.
    pub fn name(self) -> &'static str {
        match self {
            Self::Placeholder => "placeholder",
            Self::Selection => "selection",
            Self::Track => "track",
            Self::Fill => "fill",
            Self::Tooltip => "tooltip",
            Self::Before => "before",
            Self::After => "after",
            Self::Backdrop => "backdrop",
            Self::Checkmark => "checkmark",
            Self::Picker => "picker",
            Self::PickerIcon => "picker-icon",
        }
    }

    /// The tags the part exists on.
    pub fn tags(self) -> &'static [&'static str] {
        match self {
            Self::Placeholder => TEXT_INPUTS,
            Self::Selection => SELECTABLE,
            Self::Track | Self::Fill => PROGRESS,
            Self::Tooltip => TAGS,
            Self::Before | Self::After => GENERATING,
            Self::Backdrop => &["dialog", "popup"],
            Self::Checkmark => &["check-box"],
            Self::Picker | Self::PickerIcon => &["combo-box"],
        }
    }

    /// The style keys the host reads from the part; the rest of what a rule writes there does nothing.
    pub fn keys(self) -> &'static [&'static str] {
        match self {
            Self::Placeholder => &[wire::COLOR, wire::FONT_STYLE, wire::FONT_WEIGHT],
            Self::Selection => &[wire::COLOR, wire::BACKGROUND_COLOR],
            Self::Track => &[
                wire::BACKGROUND_COLOR,
                wire::BORDER_RADIUS,
                wire::BORDER_COLOR,
                wire::BORDER_WIDTH,
            ],
            Self::Fill => &[wire::BACKGROUND_COLOR, wire::BORDER_RADIUS],
            Self::Tooltip => &[wire::MAX_WIDTH],
            Self::Before | Self::After => GENERATED_BOX_KEYS,
            Self::Backdrop => &[wire::BACKGROUND_COLOR],
            Self::Checkmark => &[wire::COLOR],
            Self::Picker => &[wire::BACKGROUND_COLOR, wire::COLOR],
            Self::PickerIcon => &[wire::COLOR, wire::DISPLAY],
        }
    }

    /// Whether the part exists only when a rule gives it `content`.
    pub fn is_generated(self) -> bool {
        matches!(self, Self::Before | Self::After)
    }

    /// [`Part::keys`] on one tag: where generated content joins a component's own text, it is drawn
    /// as that text is, so only `content` is read.
    pub(crate) fn keys_on(self, tag: &str) -> &'static [&'static str] {
        let is_in_text = self.is_generated() && tag != PANEL;
        if is_in_text {
            TEXT_CONTENT_KEYS
        } else {
            self.keys()
        }
    }
}

/// A state the host reports about an element that no attribute says.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum HostState {
    /// The pointer is on it.
    Hover,
    /// It is pressed.
    Active,
    /// It has the keyboard focus.
    Focus,
    /// There is more of its content towards the top.
    ScrollableTop,
    /// There is more of its content towards the right.
    ScrollableRight,
    /// There is more of its content towards the bottom.
    ScrollableBottom,
    /// There is more of its content towards the left.
    ScrollableLeft,
    /// It was last scrolled towards the top.
    ScrolledTop,
    /// It was last scrolled towards the right.
    ScrolledRight,
    /// It was last scrolled towards the bottom.
    ScrolledBottom,
    /// It was last scrolled towards the left.
    ScrolledLeft,
    /// It is sticky, and held at the top of its scroll pane.
    StuckTop,
    /// It is sticky, and held at the right of its scroll pane.
    StuckRight,
    /// It is sticky, and held at the bottom of its scroll pane.
    StuckBottom,
    /// It is sticky, and held at the left of its scroll pane.
    StuckLeft,
}

impl HostState {
    const EVERY: [Self; 15] = [
        Self::Hover,
        Self::Active,
        Self::Focus,
        Self::ScrollableTop,
        Self::ScrollableRight,
        Self::ScrollableBottom,
        Self::ScrollableLeft,
        Self::ScrolledTop,
        Self::ScrolledRight,
        Self::ScrolledBottom,
        Self::ScrolledLeft,
        Self::StuckTop,
        Self::StuckRight,
        Self::StuckBottom,
        Self::StuckLeft,
    ];

    // Each state is the bit of its place in the list.
    fn bit(self) -> u16 {
        Self::EVERY
            .iter()
            .zip(0_u8..)
            .find(|(state, _)| **state == self)
            .map_or(0, |(_, place)| 1 << place)
    }
}

/// The set of states the host last reported for an element.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct HostStates(u16);

impl HostStates {
    /// The states of a list.
    pub fn from_states(states: &[HostState]) -> Self {
        Self(states.iter().fold(0, |bits, state| bits | state.bit()))
    }

    /// Whether the state holds.
    pub fn has(self, state: HostState) -> bool {
        self.0 & state.bit() != 0
    }
}
