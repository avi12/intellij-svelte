//! `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()` and `color()`.

use crate::javascript::number::{is_decimal, is_js_space, js_number};
use crate::values::color::space::{space_of, to_srgb, Space};

const PERCENT: f64 = 100.0;
const GRADIANS: f64 = 400.0;
const TURN: f64 = 360.0;
const LAB_LIGHTNESS: f64 = 100.0;
const LAB_AXIS: f64 = 125.0;
const LCH_CHROMA: f64 = 150.0;
const OK_LIGHTNESS: f64 = 1.0;
const OK_AXIS: f64 = 0.4;

// A number, or a percentage of `full`; `none` is zero.
fn amount(text: &str, full: f64) -> Option<f64> {
    let is_text_2 = text == "none";
    if is_text_2 {
        return Some(0.0);
    }

    let (number, scale) = text
        .strip_suffix('%')
        .map_or((text, 1.0), |number| (number, full / PERCENT));
    is_decimal(number, true).then(|| js_number(number) * scale)
}

/// An angle in degrees: a number, `deg`, `grad`, `rad` or `turn`.
pub(crate) fn degrees(text: &str) -> Option<f64> {
    let is_text = text == "none";
    if is_text {
        return Some(0.0);
    }

    let units = [
        ("deg", 1.0),
        ("grad", TURN / GRADIANS),
        ("rad", 1.0_f64.to_degrees()),
        ("turn", TURN),
    ];
    let (number, scale) = units
        .iter()
        .find_map(|(unit, scale)| text.strip_suffix(unit).map(|number| (number, *scale)))
        .unwrap_or((text, 1.0));
    is_decimal(number, true).then(|| js_number(number) * scale)
}

// The three channels of `space`, each read against what 100% of it is.
fn channels(space: Space, [first, second, third]: [&str; 3]) -> Option<[f64; 3]> {
    let share = |text: &str| amount(text, PERCENT).map(|value| value / PERCENT);
    Some(match space {
        Space::Hsl | Space::Hwb => [degrees(first)?, share(second)?, share(third)?],
        Space::Lab => [
            amount(first, LAB_LIGHTNESS)?,
            amount(second, LAB_AXIS)?,
            amount(third, LAB_AXIS)?,
        ],
        Space::Lch => [
            amount(first, LAB_LIGHTNESS)?,
            amount(second, LCH_CHROMA)?,
            degrees(third)?,
        ],
        Space::Oklab => [
            amount(first, OK_LIGHTNESS)?,
            amount(second, OK_AXIS)?,
            amount(third, OK_AXIS)?,
        ],
        Space::Oklch => [
            amount(first, OK_LIGHTNESS)?,
            amount(second, OK_AXIS)?,
            degrees(third)?,
        ],
        Space::Srgb | Space::SrgbLinear | Space::DisplayP3 => [
            amount(first, 1.0)?,
            amount(second, 1.0)?,
            amount(third, 1.0)?,
        ],
    })
}

/// The sRGB and the alpha (0 to 1) of a color function written in lower case.
pub(crate) fn function_color(value: &str) -> Option<([f64; 3], f64)> {
    let (name, rest) = value.split_once('(')?;
    let body = rest.strip_suffix(')')?;
    let mut words = body
        .split(|character: char| is_js_space(character) || character == ',' || character == '/')
        .filter(|word| !word.is_empty());
    let space = match name {
        "color" => space_of(words.next()?)?,
        "hsla" => Space::Hsl,
        other => space_of(other)
            .filter(|space| !matches!(space, Space::Srgb | Space::SrgbLinear | Space::DisplayP3))?,
    };
    let written = [words.next()?, words.next()?, words.next()?];
    let alpha = match words.next() {
        Some(text) => amount(text, 1.0)?.clamp(0.0, 1.0),
        None => 1.0,
    };
    if words.next().is_some() {
        return None;
    }

    Some((to_srgb(space, channels(space, written)?), alpha))
}
