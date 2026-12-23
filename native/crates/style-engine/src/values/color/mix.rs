//! Blending colors in any of the spaces, a hue going round either way: `color-mix()`, and what is
//! between two stops of a gradient.

use crate::values::color::parse::{color_of, words};
use crate::values::color::space::{space_of, Role, Space, TURN};
use crate::values::color::Color;
use crate::values::evaluate::shares::normalized;
use crate::values::evaluate::top_level_arguments;
use crate::values::read::percentage;

const HALF_TURN: f64 = 180.0;
const HALF: f64 = 0.5;
/// How many words `oklch longer hue` is.
const HUE_WORDS: usize = 3;

/// Which way a hue goes round the circle.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Way {
    Shorter,
    Longer,
    Increasing,
    Decreasing,
}

const WAYS: [(&str, Way); 4] = [
    ("shorter", Way::Shorter),
    ("longer", Way::Longer),
    ("increasing", Way::Increasing),
    ("decreasing", Way::Decreasing),
];

/// How two colors are blended, in a mix or along a gradient: what `in oklch longer hue` says.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Interpolation {
    space: Space,
    way: Way,
}

impl Interpolation {
    /// What a gradient of hex colors, names, `rgb()` and `hsl()` blends in.
    pub(crate) const LEGACY: Self = Self {
        space: Space::Srgb,
        way: Way::Shorter,
    };
    /// What a mix, and a gradient of the newer color functions, blends in.
    pub(crate) const MODERN: Self = Self {
        space: Space::Oklab,
        way: Way::Shorter,
    };

    /// Reads the words after `in`, and says how many it took.
    pub(crate) fn read(words: &[impl AsRef<str>]) -> Option<(Self, usize)> {
        let word = |index: usize| words.get(index).map(AsRef::as_ref);
        let space = space_of(word(0)?)?;
        let is_hue = word(2) == Some("hue");
        if !is_hue {
            let way = Way::Shorter;
            return Some((Self { space, way }, 1));
        }

        let (_, way) = WAYS.iter().find(|(name, _)| Some(*name) == word(1))?;
        space
            .is_polar()
            .then_some((Self { space, way: *way }, HUE_WORDS))
    }

    /// Whether a straight line through sRGB, as a screen blends, gives the colors between two.
    pub(crate) fn is_straight(self, first: &Color, second: &Color) -> bool {
        self.space == Space::Srgb && first.alpha == second.alpha
    }

    /// The color `progress` of the way (0 to 1) from the first to the second.
    pub(crate) fn blend(self, first: Color, second: Color, progress: f64) -> Color {
        let first = first.converted(self.space);
        let second = second.converted(self.space);
        between(first, second, progress, self.way)
    }
}

// `in oklch longer hue`, with nothing after it.
fn method_of(text: &str) -> Option<Interpolation> {
    let (first, rest) = words(text)
        .split_first()
        .map(|(first, rest)| (*first, rest.to_vec()))?;
    let (how, taken) = Interpolation::read(&rest)?;
    let is_method = first == "in" && taken == rest.len();
    is_method.then_some(how)
}

// `red 30%` or `30% red`.
fn item_of(text: &str) -> Option<(Color, Option<f64>)> {
    match words(text).as_slice() {
        [color] => Some((color_of(color)?, None)),
        [first, second] => {
            let (color, share) = match percentage(second) {
                Some(share) => (first, share),
                None => (second, percentage(first)?),
            };
            Some((color_of(color)?, Some(share)))
        }
        _ => None,
    }
}

// The second hue moved by whole turns to the side the way goes.
fn turned(first: f64, second: f64, way: Way) -> f64 {
    let first = first.rem_euclid(TURN);
    let second = second.rem_euclid(TURN);
    let turn = second - first;
    let is_same = turn == 0.0;
    if is_same {
        let is_whole_turn = way == Way::Longer;
        return if is_whole_turn { TURN } else { 0.0 };
    }

    let should_wrap = match way {
        Way::Shorter => turn.abs() > HALF_TURN,
        Way::Longer => turn.abs() < HALF_TURN,
        Way::Increasing => turn < 0.0,
        Way::Decreasing => turn > 0.0,
    };
    if should_wrap {
        turn - TURN.copysign(turn)
    } else {
        turn
    }
}

fn between(first: Color, second: Color, progress: f64, way: Way) -> Color {
    let share = |left: f64, right: f64| left + (right - left) * progress;
    let alpha = match (first.alpha, second.alpha) {
        (Some(left), Some(right)) => Some(share(left, right)),
        (left, right) => left.or(right),
    };
    let weight = |color: &Color| color.alpha.or(alpha).unwrap_or(1.0);
    let whole = alpha.unwrap_or(1.0);
    let is_seen = whole > 0.0;
    let mut channels = [None; 3];
    let pairs = first.channels.into_iter().zip(second.channels);
    for ((channel, (left, right)), role) in channels.iter_mut().zip(pairs).zip(first.space.roles())
    {
        let (Some(from), Some(to)) = (left.or(right), right.or(left)) else {
            continue;
        };
        let is_hue = role == Role::Hue;
        *channel = Some(if is_hue {
            from.rem_euclid(TURN) + turned(from, to, way) * progress
        } else if is_seen {
            share(from * weight(&first), to * weight(&second)) / whole
        } else {
            share(from, to)
        });
    }

    Color {
        space: first.space,
        channels,
        alpha,
    }
}

/// The color of what is between the parentheses of a `color-mix()`, in lower case.
pub(super) fn color_mix(body: &str) -> Option<Color> {
    let arguments = top_level_arguments(body);
    let (first, rest) = arguments.split_first()?;
    let (how, items) = match method_of(first) {
        Some(how) => (how, rest),
        None => (Interpolation::MODERN, arguments.as_slice()),
    };
    let items = items
        .iter()
        .map(|item| item_of(item))
        .collect::<Option<Vec<_>>>()?;
    let shares: Vec<Option<f64>> = items.iter().map(|(_, share)| *share).collect();
    let (shares, leftover) = normalized(&shares)?;
    let mut colors = items
        .into_iter()
        .map(|(color, _)| color.converted(how.space))
        .zip(shares);
    let (first, share) = colors.next()?;
    let (mixed, _) = colors.fold((first, share), |(mixed, before), (color, share)| {
        let total = before + share;
        let has_shares = total > 0.0;
        let progress = if has_shares { share / total } else { HALF };
        (how.blend(mixed, color, progress), total)
    });
    Some(mixed.with_alpha(mixed.alpha.map(|alpha| alpha * (1.0 - leftover))))
}
