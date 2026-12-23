//! Reads a color as it is written.

use crate::javascript::number::{is_js_space, js_trim};
use crate::values::color::mix::color_mix;
use crate::values::color::named::named_color;
use crate::values::color::relative::{relative_alpha, relative_color};
use crate::values::color::space::{space_of, Space};
use crate::values::color::{Color, BYTE};
use crate::values::evaluate::math::kind::Base;
use crate::values::evaluate::math::Names;
use crate::values::evaluate::{close_paren_of, name_end};
use crate::values::read::quantity_with;

const PERCENT: f64 = 100.0;
const LAB_LIGHTNESS: f64 = 100.0;
const LAB_AXIS: f64 = 125.0;
const LCH_CHROMA: f64 = 150.0;
const OK_AXIS: f64 = 0.4;
const NONE: &str = "none";
const ORIGIN: &str = "from ";
const SHORT_HEX_DIGITS: usize = 4;
const CHANNELS: usize = 3;

/// The channels of a color function and its alpha, as they are written.
#[derive(Debug, PartialEq)]
pub(super) struct Written<'text> {
    pub(super) channels: [&'text str; CHANNELS],
    pub(super) alpha: Option<&'text str>,
}

/// One channel as it was read, with nothing in it for `none`.
#[derive(Debug, Clone, Copy)]
struct Channel(Option<f64>);

impl Channel {
    fn divided(self, whole: f64) -> Self {
        Self(self.0.map(|amount| amount / whole))
    }

    fn within(self, least: f64, most: f64) -> Self {
        Self(self.0.map(|amount| amount.clamp(least, most)))
    }
}

// Splits outside parentheses where `is_separator` says.
fn split(text: &str, is_separator: impl Fn(char) -> bool) -> Vec<&str> {
    let mut parts = Vec::new();
    let mut depth = 0_i32;
    let mut start = 0;
    for (index, character) in text.char_indices() {
        match character {
            '(' => depth += 1,
            ')' => depth -= 1,
            _ => {}
        }

        let is_end = depth == 0 && is_separator(character);
        if is_end {
            parts.push(text.get(start..index).unwrap_or_default());
            start = index + character.len_utf8();
        }
    }

    parts.push(text.get(start..).unwrap_or_default());
    parts
}

/// The parts of a function outside parentheses, split at its spaces.
pub(super) fn words(text: &str) -> Vec<&str> {
    let mut found = split(text, is_js_space);
    found.retain(|word| !word.is_empty());
    found
}

impl<'text> Written<'text> {
    /// Reads `r g b / a`, and the older `r, g, b, a`.
    pub(super) fn read(body: &'text str) -> Option<Self> {
        let sides = split(body, |character| character == '/');
        let (body, slashed) = match sides.as_slice() {
            [body] => (*body, None),
            [body, alpha] => (*body, Some(js_trim(alpha))),
            _ => return None,
        };
        let listed: Vec<&str> = split(body, |character| character == ',')
            .into_iter()
            .map(js_trim)
            .collect();
        let is_list = listed.len() > 1;
        let parts = if is_list { listed } else { words(body) };
        match (parts.as_slice(), slashed) {
            ([first, second, third], alpha) => Some(Self {
                channels: [first, second, third],
                alpha,
            }),
            ([first, second, third, alpha], None) => Some(Self {
                channels: [first, second, third],
                alpha: Some(alpha),
            }),
            _ => None,
        }
    }
}

// A number, or a percentage of `whole`.
fn amount(text: &str, whole: f64, names: Names<'_>) -> Option<Channel> {
    let is_none = text == NONE;
    if is_none {
        return Some(Channel(None));
    }

    let found = quantity_with(text, names)?;
    let share = || found.amount_in(Some(Base::Percent));
    found
        .amount_in(None)
        .or_else(|| share().map(|share| share * whole / PERCENT))
        .map(|amount| Channel(Some(amount)))
}

// A hue in degrees, a number being degrees too.
fn hue(text: &str, names: Names<'_>) -> Option<Channel> {
    let is_none = text == NONE;
    if is_none {
        return Some(Channel(None));
    }

    let found = quantity_with(text, names)?;
    found
        .amount_in(Some(Base::Angle))
        .or_else(|| found.amount_in(None))
        .map(|amount| Channel(Some(amount)))
}

fn alpha_of(text: Option<&str>, names: Names<'_>) -> Option<Channel> {
    match text {
        Some(text) => amount(text, 1.0, names).map(|alpha| alpha.within(0.0, 1.0)),
        None => Some(Channel(Some(1.0))),
    }
}

/// The color of a function's channels, read with the `names` they may use.
pub(super) fn from_channels(
    space: Space,
    is_bytes: bool,
    written: &Written<'_>,
    names: Names<'_>,
) -> Option<Color> {
    let [first, second, third] = written.channels;
    let read = |text: &str, whole: f64| amount(text, whole, names);
    let share = |text: &str| read(text, PERCENT).map(|channel| channel.divided(PERCENT));
    let byte = |text: &str| read(text, BYTE).map(|channel| channel.divided(BYTE));
    let most = f64::INFINITY;
    let channels = match space {
        Space::Srgb if is_bytes => [byte(first)?, byte(second)?, byte(third)?],
        Space::Hsl => [
            hue(first, names)?,
            share(second)?.within(0.0, most),
            share(third)?,
        ],
        Space::Hwb => [
            hue(first, names)?,
            share(second)?.within(0.0, most),
            share(third)?.within(0.0, most),
        ],
        Space::Lab => [
            read(first, LAB_LIGHTNESS)?.within(0.0, LAB_LIGHTNESS),
            read(second, LAB_AXIS)?,
            read(third, LAB_AXIS)?,
        ],
        Space::Lch => [
            read(first, LAB_LIGHTNESS)?.within(0.0, LAB_LIGHTNESS),
            read(second, LCH_CHROMA)?.within(0.0, most),
            hue(third, names)?,
        ],
        Space::Oklab => [
            read(first, 1.0)?.within(0.0, 1.0),
            read(second, OK_AXIS)?,
            read(third, OK_AXIS)?,
        ],
        Space::Oklch => [
            read(first, 1.0)?.within(0.0, 1.0),
            read(second, OK_AXIS)?.within(0.0, most),
            hue(third, names)?,
        ],
        _ => [read(first, 1.0)?, read(second, 1.0)?, read(third, 1.0)?],
    };
    let Channel(alpha) = alpha_of(written.alpha, names)?;
    Some(Color {
        space,
        channels: channels.map(|Channel(amount)| amount),
        alpha,
    })
}

/// The space of a color function, and whether its channels run to 255.
pub(super) fn function_space(name: &str) -> Option<(Space, bool)> {
    Some(match name {
        "rgb" | "rgba" => (Space::Srgb, true),
        "hsl" | "hsla" => (Space::Hsl, false),
        "hwb" => (Space::Hwb, false),
        "lab" => (Space::Lab, false),
        "lch" => (Space::Lch, false),
        "oklab" => (Space::Oklab, false),
        "oklch" => (Space::Oklch, false),
        _ => return None,
    })
}

/// The space `color()` names, which is one of red, green and blue or of X, Y and Z.
pub(super) fn named_space(name: &str) -> Option<Space> {
    space_of(name).filter(|space| !space.is_polar() && !matches!(space, Space::Lab | Space::Oklab))
}

fn plain_function(name: &str, body: &str) -> Option<Color> {
    let is_named = name == "color";
    if is_named {
        let (space, rest) = js_trim(body).split_once(is_js_space)?;
        return from_channels(named_space(space)?, false, &Written::read(rest)?, &[]);
    }

    let (space, is_bytes) = function_space(name)?;
    from_channels(space, is_bytes, &Written::read(body)?, &[])
}

fn hex_color(digits: &str) -> Option<Color> {
    let is_hex = matches!(digits.len(), 3 | 4 | 6 | 8)
        && digits.bytes().all(|byte| byte.is_ascii_hexdigit());
    if !is_hex {
        return None;
    }

    let is_short = digits.len() <= SHORT_HEX_DIGITS;
    let digits: String = if is_short {
        digits.chars().flat_map(|digit| [digit, digit]).collect()
    } else {
        digits.to_owned()
    };
    Color::from_hex(&format!("#{digits}"))
}

/// Reads a color; one that depends on the element or the theme (`currentcolor`, `Canvas`,
/// `light-dark()`) is worked out before.
pub(crate) fn color_of(text: &str) -> Option<Color> {
    let value = js_trim(text).to_ascii_lowercase();
    if let Some(digits) = value.strip_prefix('#') {
        return hex_color(digits);
    }

    let open = name_end(&value);
    let is_name = open == value.len();
    if is_name {
        return Color::from_hex(&named_color(&value)?);
    }

    let name = value.get(..open)?;
    let is_call = value.as_bytes().get(open) == Some(&b'(')
        && close_paren_of(&value, open) + 1 == value.len();
    if !is_call {
        return None;
    }

    let body = js_trim(value.get(open + 1..value.len() - 1)?);
    match name {
        "color-mix" => color_mix(body),
        "contrast-color" => color_of(body).map(|color| color.contrasting()),
        "alpha" => relative_alpha(body.strip_prefix(ORIGIN)?),
        _ => match body.strip_prefix(ORIGIN) {
            Some(rest) => relative_color(name, rest),
            None => plain_function(name, body),
        },
    }
}
