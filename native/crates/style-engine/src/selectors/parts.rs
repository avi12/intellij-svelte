//! The parts of a component a stylesheet can reach with a pseudo-element, and the states only the
//! host knows: the one place that says which exist; `src/protocol/names/parts.ts` mirrors the names.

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
}

/// The pseudo-element each part is written as, in the order the error names them.
pub(crate) const PSEUDO_ELEMENTS: [(&str, Part); 6] = [
    ("placeholder", Part::Placeholder),
    ("selection", Part::Selection),
    ("-webkit-progress-bar", Part::Track),
    ("-webkit-progress-value", Part::Fill),
    ("-moz-progress-bar", Part::Fill),
    ("-intellij-tooltip", Part::Tooltip),
];

const TEXT_INPUTS: &[&str] = &["text-field", "password-field", "number-field", "text-area"];
const SELECTABLE: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "list",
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
        }
    }

    /// The tags the part exists on.
    pub fn tags(self) -> &'static [&'static str] {
        match self {
            Self::Placeholder => TEXT_INPUTS,
            Self::Selection => SELECTABLE,
            Self::Track | Self::Fill => PROGRESS,
            Self::Tooltip => TAGS,
        }
    }

    /// The style keys the host reads from the part; the rest of what a rule writes there does nothing.
    pub fn keys(self) -> &'static [&'static str] {
        match self {
            Self::Placeholder => &[wire::COLOR],
            Self::Selection => &[wire::COLOR, wire::BACKGROUND_COLOR],
            Self::Track => &[
                wire::BACKGROUND_COLOR,
                wire::BORDER_RADIUS,
                wire::BORDER_COLOR,
                wire::BORDER_WIDTH,
            ],
            Self::Fill => &[wire::BACKGROUND_COLOR, wire::BORDER_RADIUS],
            Self::Tooltip => &[wire::MAX_WIDTH],
        }
    }
}

/// A state the host reports about an element that no attribute says.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum HostState {
    /// The pointer is on it.
    Hover,
    /// It is pressed.
    Active,
    /// It has the keyboard focus.
    Focus,
}

impl HostState {
    const fn bit(self) -> u8 {
        match self {
            Self::Hover => 1,
            Self::Active => 2,
            Self::Focus => 1 << 2,
        }
    }
}

/// The set of states the host last reported for an element.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct HostStates(u8);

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
