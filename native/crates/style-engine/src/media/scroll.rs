//! `scroll-state()`: where a scroll pane can scroll to and was scrolled last, and at which side a
//! sticky element is held.

use crate::selectors::parts::{HostState, HostStates};

const TOP: usize = 0;
const RIGHT: usize = 1;
const BOTTOM: usize = 2;
const LEFT: usize = 3;
const EVERY_SIDE: &[usize] = &[TOP, RIGHT, BOTTOM, LEFT];
const NONE: &str = "none";

/// The words a side is asked by. The writing mode of an IDE is horizontal, from the left.
const SIDES: [(&str, &[usize]); 12] = [
    ("top", &[TOP]),
    ("block-start", &[TOP]),
    ("right", &[RIGHT]),
    ("inline-end", &[RIGHT]),
    ("bottom", &[BOTTOM]),
    ("block-end", &[BOTTOM]),
    ("left", &[LEFT]),
    ("inline-start", &[LEFT]),
    ("y", &[TOP, BOTTOM]),
    ("block", &[TOP, BOTTOM]),
    ("x", &[RIGHT, LEFT]),
    ("inline", &[RIGHT, LEFT]),
];

/// What the host reports of each side, in the order top, right, bottom, left.
const FEATURES: [(&str, [HostState; 4]); 3] = [
    (
        "scrollable",
        [
            HostState::ScrollableTop,
            HostState::ScrollableRight,
            HostState::ScrollableBottom,
            HostState::ScrollableLeft,
        ],
    ),
    (
        "scrolled",
        [
            HostState::ScrolledTop,
            HostState::ScrolledRight,
            HostState::ScrolledBottom,
            HostState::ScrolledLeft,
        ],
    ),
    (
        "stuck",
        [
            HostState::StuckTop,
            HostState::StuckRight,
            HostState::StuckBottom,
            HostState::StuckLeft,
        ],
    ),
];

/// One feature of `scroll-state()` with what it is compared with.
#[derive(Debug, Clone)]
pub(crate) struct ScrollTest {
    /// Any of these holds.
    states: Vec<HostState>,
    /// `none`: none of them does.
    is_none: bool,
}

impl ScrollTest {
    /// Reads `scrollable: top`, `scrolled: none` or `scrollable` alone.
    pub(crate) fn read(name: &str, value: Option<&str>) -> Result<Self, String> {
        let lower = name.to_ascii_lowercase();
        let Some((_, states)) = FEATURES.iter().find(|(known, _)| *known == lower) else {
            return Err(format!(
                "scroll-state({name}) is not something the IDE says (it says scrollable, scrolled and stuck)"
            ));
        };

        let word = value.map(str::to_ascii_lowercase);
        let is_none = word.as_deref() == Some(NONE);
        let sides = match word.as_deref() {
            None | Some(NONE) => EVERY_SIDE,
            Some(word) => SIDES
                .iter()
                .find(|(known, _)| *known == word)
                .map(|(_, sides)| *sides)
                .ok_or_else(|| {
                    let known = SIDES.map(|(known, _)| known).join(", ");
                    format!("{name} takes none, {known}, not \"{word}\"")
                })?,
        };
        Ok(Self {
            states: sides
                .iter()
                .filter_map(|side| states.get(*side).copied())
                .collect(),
            is_none,
        })
    }

    pub(super) fn matches(&self, states: HostStates) -> bool {
        self.states.iter().any(|state| states.has(*state)) != self.is_none
    }
}
