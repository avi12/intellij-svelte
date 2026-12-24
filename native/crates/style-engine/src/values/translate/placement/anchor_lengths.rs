//! `anchor()` and `anchor-size()`: lengths measured on another element, which only the host can.

use crate::values::evaluate::math::Asks;
use crate::values::read::{length_percentage_asking, percentage, LengthPercentage};
use crate::values::top_level_arguments;
use crate::values::translate::MAX_GAP_VALUES;
use crate::values::value::split_value;

const NAME_PREFIX: &str = "--";
const ANCHOR: &str = "anchor";
const ANCHOR_SIZE: &str = "anchor-size";
/// Sides that mean the same on both axes.
const SIDES: [&str; 7] = [
    "inside",
    "outside",
    "start",
    "end",
    "self-start",
    "self-end",
    "center",
];
const WIDTH: &str = "width";
const HEIGHT: &str = "height";
const SIZES: [(&str, &str); 6] = [
    (WIDTH, WIDTH),
    ("inline", WIDTH),
    ("self-inline", WIDTH),
    (HEIGHT, HEIGHT),
    ("block", HEIGHT),
    ("self-block", HEIGHT),
];

/// The axis a property measures along.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Axis {
    Across,
    Down,
}

impl Axis {
    /// The axis of a style key: `marginTop` and `height` are down, `left` and `width` across.
    pub(crate) fn of_key(key: &str) -> Self {
        let lower = key.to_ascii_lowercase();
        let is_down = ["top", "bottom", "height"]
            .iter()
            .any(|side| lower.ends_with(side));
        if is_down {
            Self::Down
        } else {
            Self::Across
        }
    }

    const fn sides(self) -> [&'static str; 2] {
        match self {
            Self::Across => ["left", "right"],
            Self::Down => ["top", "bottom"],
        }
    }

    const fn size(self) -> &'static str {
        match self {
            Self::Across => WIDTH,
            Self::Down => HEIGHT,
        }
    }

    const fn inset_asks(self) -> Asks {
        match self {
            Self::Across => |name, inner| asked(Self::Across, true, name, inner),
            Self::Down => |name, inner| asked(Self::Down, true, name, inner),
        }
    }

    const fn size_asks(self) -> Asks {
        match self {
            Self::Across => |name, inner| asked(Self::Across, false, name, inner),
            Self::Down => |name, inner| asked(Self::Down, false, name, inner),
        }
    }
}

// The words of a call's first argument, in either order: a name, and what is asked of the anchor
struct Reference {
    name: Option<String>,
    word: Option<String>,
}

fn reference(text: &str) -> Option<Reference> {
    let words = split_value(text);
    let (names, others): (Vec<_>, Vec<_>) = words
        .into_iter()
        .partition(|word| word.starts_with(NAME_PREFIX));
    let is_readable = names.len() <= 1 && others.len() <= 1;
    is_readable.then(|| Reference {
        name: names.into_iter().next(),
        word: others.into_iter().next().map(|word| word.to_lowercase()),
    })
}

fn side(word: &str, axis: Axis) -> Option<String> {
    let is_side = SIDES.contains(&word) || axis.sides().contains(&word);
    let is_share = percentage(word).is_some();
    (is_side || is_share).then(|| word.to_owned())
}

fn size(word: Option<&str>, axis: Axis) -> Option<String> {
    let Some(word) = word else {
        return Some(axis.size().to_owned());
    };

    SIZES
        .iter()
        .find(|(name, _)| *name == word)
        .map(|(_, size)| (*size).to_owned())
}

// The call in one form: `anchor(--tip bottom, 10px)`, the name and the length only where given
fn asked(axis: Axis, is_inset: bool, name: &str, inner: &str) -> Option<String> {
    let is_known = name == ANCHOR_SIZE || (is_inset && name == ANCHOR);
    let arguments = top_level_arguments(inner);
    let is_malformed = !is_known || arguments.len() > MAX_GAP_VALUES;
    if is_malformed {
        return None;
    }

    // `anchor-size(10px)` gives the length alone
    let first = arguments.first().copied().unwrap_or_default();
    let asks = if is_inset {
        axis.inset_asks()
    } else {
        axis.size_asks()
    };
    let is_length_alone = name == ANCHOR_SIZE
        && arguments.len() == 1
        && length_percentage_asking(first, asks).is_some();
    let (wanted, fallback) = if is_length_alone {
        ("", Some(first))
    } else {
        (first, arguments.get(1).copied())
    };
    let Reference { name: anchor, word } = reference(wanted)?;
    let is_side = name == ANCHOR;
    let measured = if is_side {
        side(word.as_deref()?, axis)?
    } else {
        size(word.as_deref(), axis)?
    };
    let mut written =
        anchor.map_or_else(|| measured.clone(), |anchor| format!("{anchor} {measured}"));
    if let Some(fallback) = fallback {
        let length = length_percentage_asking(fallback, asks)?;
        written = format!("{written}, {length}");
    }

    Some(format!("{name}({written})"))
}

/// A length of an inset, which may be measured on an anchor.
pub(crate) fn inset_length(text: &str, axis: Axis) -> Option<LengthPercentage> {
    length_percentage_asking(text, axis.inset_asks())
}

/// A length of a size or a margin, which may be the size of an anchor.
pub(crate) fn sized_length(text: &str, axis: Axis) -> Option<LengthPercentage> {
    length_percentage_asking(text, axis.size_asks())
}
