//! CSS lengths written as px before a value is evaluated: absolute units are
//! fixed ratios, font units read the element's and the root's font size, viewport units the
//! surface's size and container units the nearest container's.

mod font;

pub use font::{FontMeasures, FontUnits, Fonts};

use crate::javascript::number::{format_number, js_round};
use crate::values::evaluate::math::kind::Base;
use crate::values::read::length_in;

/// The IDE's default UI font size in CSS px: what `em` and `rem` stand for when no `font-size` is set.
pub const DEFAULT_FONT_SIZE: f64 = 13.0;

const PIXELS_PER_INCH: f64 = 96.0;
const CENTIMETERS_PER_INCH: f64 = 2.54;
const MILLIMETERS_PER_INCH: f64 = 25.4;
const QUARTERS_PER_INCH: f64 = 101.6;
const POINTS_PER_INCH: f64 = 72.0;
const PICAS_PER_INCH: f64 = 6.0;
const DEGREES_PER_TURN: f64 = 360.0;
const GRADIANS_PER_TURN: f64 = 400.0;
const THOUSAND: f64 = 1000.0;
const PERCENT: f64 = 100.0;
const PRECISION: f64 = 1000.0;
// `svw`, `lvw` and `dvw` are `vw`: an IDE surface has no browser chrome that comes and goes.
const VIEWPORT_PREFIXES: [char; 3] = ['s', 'l', 'd'];

/// A size in CSS px, where the host has reported one.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct Extent {
    /// CSS px.
    pub width: f64,
    /// CSS px.
    pub height: f64,
}

/// What the relative units of one element stand for.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Units {
    /// The element's font size (its parent's while `font-size` itself is read).
    pub font_size: f64,
    /// The root element's font size.
    pub root_font_size: f64,
    /// The rest of what the element's font is.
    pub font: FontUnits,
    /// The rest of what the root element's font is.
    pub root_font: FontUnits,
    /// The surface (tool window, dialog, editor) the element is in.
    pub viewport: Extent,
    /// The nearest container's width, when one is sized; the viewport's otherwise.
    pub container_width: Option<f64>,
    /// The nearest size container's height, when one is sized; the viewport's otherwise.
    pub container_height: Option<f64>,
}

impl Default for Units {
    fn default() -> Self {
        Self {
            font_size: DEFAULT_FONT_SIZE,
            root_font_size: DEFAULT_FONT_SIZE,
            font: FontUnits::default(),
            root_font: FontUnits::default(),
            viewport: Extent::default(),
            container_width: None,
            container_height: None,
        }
    }
}

fn fixed_pixels(unit: &str) -> Option<f64> {
    let inch = PIXELS_PER_INCH;
    Some(match unit {
        "px" => 1.0,
        "in" => inch,
        "cm" => inch / CENTIMETERS_PER_INCH,
        "mm" => inch / MILLIMETERS_PER_INCH,
        "q" => inch / QUARTERS_PER_INCH,
        "pt" => inch / POINTS_PER_INCH,
        "pc" => inch / PICAS_PER_INCH,
        _ => return None,
    })
}

fn font_pixels(unit: &str, units: &Units) -> Option<f64> {
    match unit.strip_prefix('r') {
        Some(rest) => units.root_font.pixels(rest, units.root_font_size),
        None => units.font.pixels(unit, units.font_size),
    }
}

fn box_pixels(unit: &str, width: f64, height: f64) -> Option<f64> {
    let side = match unit {
        "w" | "i" => width,
        "h" | "b" => height,
        "min" => width.min(height),
        "max" => width.max(height),
        _ => return None,
    };
    Some(side / PERCENT)
}

impl Units {
    /// How many px one of `unit` (lower case) is, `None` for a unit that is not a length.
    pub fn pixels_per(&self, unit: &str) -> Option<f64> {
        if let Some(found) = fixed_pixels(unit) {
            return Some(found);
        }

        if let Some(found) = font_pixels(unit, self) {
            return Some(found);
        }

        let Extent { width, height } = self.viewport;
        if let Some(rest) = unit.strip_prefix("cq") {
            let container_width = self.container_width.unwrap_or(width);
            let container_height = self.container_height.unwrap_or(height);
            return box_pixels(rest, container_width, container_height);
        }

        let unprefixed = unit
            .strip_prefix(VIEWPORT_PREFIXES)
            .filter(|rest| rest.starts_with('v'))
            .unwrap_or(unit);
        box_pixels(unprefixed.strip_prefix('v')?, width, height)
    }
}

// What one of a unit that is not a length is, in the unit its base is worked out in.
fn plain_unit(unit: &str) -> Option<(Base, f64)> {
    Some(match unit {
        "%" => (Base::Percent, 1.0),
        "deg" => (Base::Angle, 1.0),
        "grad" => (Base::Angle, DEGREES_PER_TURN / GRADIANS_PER_TURN),
        "rad" => (Base::Angle, 1.0_f64.to_degrees()),
        "turn" => (Base::Angle, DEGREES_PER_TURN),
        "s" => (Base::Time, 1.0),
        "ms" => (Base::Time, 1.0 / THOUSAND),
        "hz" => (Base::Frequency, 1.0),
        "khz" => (Base::Frequency, THOUSAND),
        "dppx" | "x" => (Base::Resolution, 1.0),
        "dpi" => (Base::Resolution, 1.0 / PIXELS_PER_INCH),
        "dpcm" => (Base::Resolution, CENTIMETERS_PER_INCH / PIXELS_PER_INCH),
        "fr" => (Base::Flex, 1.0),
        _ => return None,
    })
}

/// What one of `unit` (lower case) counts in, and how much of it. Without `units`, a length that
/// depends on the element is not known.
pub(crate) fn unit_of(unit: &str, units: Option<&Units>) -> Option<(Base, f64)> {
    if let Some(found) = plain_unit(unit) {
        return Some(found);
    }

    let pixels = match units {
        Some(units) => units.pixels_per(unit),
        None => fixed_pixels(unit),
    };
    pixels.map(|factor| (Base::Length, factor))
}

/// The number a text starts with and where it ends, `None` when it starts with something else.
pub(crate) fn leading_number(text: &str) -> Option<(f64, usize)> {
    let end = number_end(text.as_bytes(), 0)?;
    let amount = text.get(..end)?.parse().ok()?;
    Some((amount, end))
}

/// A length a query or a fixed value can be read in without an element: px, the absolute units,
/// and the font units at the default font size. A share of a surface is not known there.
pub fn absolute_length(text: &str) -> Option<f64> {
    let units = Units {
        viewport: Extent {
            width: f64::NAN,
            height: f64::NAN,
        },
        ..Units::default()
    };
    length_in(text, &units).filter(|pixels| !pixels.is_nan())
}

fn digits_from(bytes: &[u8], from: usize) -> usize {
    bytes.get(from..).map_or(0, |rest| {
        rest.iter().take_while(|byte| byte.is_ascii_digit()).count()
    }) + from
}

// Where a number starting at `start` ends: `[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?`.
fn number_end(bytes: &[u8], start: usize) -> Option<usize> {
    let is_signed = matches!(bytes.get(start), Some(b'-' | b'+'));
    let whole_start = start + usize::from(is_signed);
    let mut end = digits_from(bytes, whole_start);
    let has_whole = end > whole_start;
    let is_bytes_get_end = bytes.get(end) == Some(&b'.');
    if is_bytes_get_end {
        let fraction_end = digits_from(bytes, end + 1);
        let has_fraction = fraction_end > end + 1;
        let is_has_whole_has_fraction = !has_whole && !has_fraction;
        if is_has_whole_has_fraction {
            return None;
        }

        if has_fraction {
            end = fraction_end;
        }
    } else if !has_whole {
        return None;
    }

    let is_exponent = matches!(bytes.get(end), Some(b'e' | b'E'));
    if is_exponent {
        let signed = matches!(bytes.get(end + 1), Some(b'-' | b'+'));
        let digits_start = end + 1 + usize::from(signed);
        let digits_end = digits_from(bytes, digits_start);
        let is_digits_end_digits_start = digits_end > digits_start;
        if is_digits_end_digits_start {
            end = digits_end;
        }
    }

    Some(end)
}

fn is_name_byte(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'#') || !byte.is_ascii()
}

fn rounded(value: f64) -> String {
    format_number(js_round(value * PRECISION) / PRECISION)
}

// What a number and its unit become: px for a length, `None` to keep it as written.
fn converted(amount: f64, unit: &str, units: &Units) -> Option<String> {
    let lower = unit.to_lowercase();
    let is_lower_px = lower == "px";
    if is_lower_px {
        return None;
    }

    units
        .pixels_per(&lower)
        .map(|factor| format!("{}px", rounded(amount * factor)))
}

// Where the name, string or `url(...)` at `start` ends.
fn skipped_end(text: &str, bytes: &[u8], start: usize) -> usize {
    let first = bytes.get(start).copied().unwrap_or_default();
    if matches!(first, b'"' | b'\'') {
        let after = start + 1;
        return text
            .get(after..)
            .and_then(|rest| rest.find(char::from(first)))
            .map_or(text.len(), |offset| after + offset + 1);
    }

    let mut end = start;
    while bytes.get(end).copied().is_some_and(is_name_byte) {
        end += 1;
    }

    let name = text.get(start..end).unwrap_or_default();
    let is_url = name.eq_ignore_ascii_case("url") && bytes.get(end) == Some(&b'(');
    if is_url {
        return text
            .get(end..)
            .and_then(|rest| rest.find(')'))
            .map_or(text.len(), |offset| end + offset + 1);
    }

    end.max(start + 1)
}

/// The value with every length in a unit the host does not read written in px; `%`, times,
/// angles, numbers without a unit and unknown units are left as written.
pub fn resolve_units(value: &str, units: &Units) -> String {
    let bytes = value.as_bytes();
    let mut out = String::with_capacity(value.len());
    let mut copied = 0;
    let mut cursor = 0;
    while let Some(&byte) = bytes.get(cursor) {
        let next = bytes.get(cursor + 1).copied().unwrap_or_default();
        let is_signed_number =
            matches!(byte, b'-' | b'+') && (next.is_ascii_digit() || next == b'.');
        let starts_number = byte.is_ascii_digit() || byte == b'.' || is_signed_number;
        let starts_skipped = is_name_byte(byte) || matches!(byte, b'"' | b'\'');
        if !starts_number {
            cursor = if starts_skipped {
                skipped_end(value, bytes, cursor)
            } else {
                cursor + 1
            };
            continue;
        }

        let Some(number_stop) = number_end(bytes, cursor) else {
            cursor += 1;
            continue;
        };
        let mut unit_stop = number_stop;
        while bytes.get(unit_stop).is_some_and(u8::is_ascii_alphabetic) {
            unit_stop += 1;
        }

        let number = value.get(cursor..number_stop).unwrap_or_default();
        let unit = value.get(number_stop..unit_stop).unwrap_or_default();
        let replacement = number
            .parse::<f64>()
            .ok()
            .and_then(|amount| converted(amount, unit, units));
        if let Some(replacement) = replacement {
            out.push_str(value.get(copied..cursor).unwrap_or_default());
            out.push_str(&replacement);
            copied = unit_stop;
        }

        cursor = unit_stop.max(cursor + 1);
    }

    let is_copied = copied == 0;
    if is_copied {
        return value.to_owned();
    }

    out.push_str(value.get(copied..).unwrap_or_default());
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const FONT_SIZE: f64 = 20.0;
    const ROOT_FONT_SIZE: f64 = 10.0;
    const VIEWPORT_WIDTH: f64 = 800.0;
    const VIEWPORT_HEIGHT: f64 = 400.0;
    const CONTAINER_WIDTH: f64 = 300.0;

    fn units() -> Units {
        Units {
            font_size: FONT_SIZE,
            root_font_size: ROOT_FONT_SIZE,
            viewport: Extent {
                width: VIEWPORT_WIDTH,
                height: VIEWPORT_HEIGHT,
            },
            container_width: Some(CONTAINER_WIDTH),
            ..Units::default()
        }
    }

    #[test]
    fn writes_every_length_unit_in_px() {
        let cases = [
            ("1in 1cm 10mm 4q", "96px 37.795px 37.795px 3.78px"),
            ("12pt 1pc", "16px 16px"),
            (
                "2em 1.5rem 1ex 2ch 1lh 1rlh",
                "40px 15px 10px 20px 24px 12px",
            ),
            ("10vw 10vh 10vmin 10vmax", "80px 40px 40px 80px"),
            ("10svh 10dvw 10lvmax 10vi 10vb", "40px 80px 80px 80px 40px"),
            ("10cqw 10cqh 10cqmin 10cqi", "30px 40px 30px 30px"),
            ("-1.5em .5rem 1e1px", "-30px 5px 1e1px"),
            ("1.5s 200ms 90deg", "1.5s 200ms 90deg"),
        ];
        for (written, expected) in cases {
            assert_eq!(resolve_units(written, &units()), expected, "{written}");
        }
    }

    #[test]
    fn leaves_names_strings_colors_and_percentages() {
        let kept = "#1e3 h1em url(a2em.png) \"3em\" 50% 2 --x2em translate-2em";
        assert_eq!(resolve_units(kept, &units()), kept);
        assert_eq!(
            resolve_units("calc(100% - 2em)", &units()),
            "calc(100% - 40px)"
        );
    }

    #[test]
    fn reads_fixed_lengths_for_queries() {
        assert_eq!(absolute_length("1in"), Some(96.0));
        assert_eq!(absolute_length("2em"), Some(26.0));
        assert_eq!(absolute_length("0"), Some(0.0));
        assert_eq!(absolute_length("10vw"), None);
        assert_eq!(absolute_length("em"), None);
    }
}
