//! One reader for each kind of value CSS has, which every property reads with: a number, a length,
//! a share, an angle, a time. Each takes a plain value or a math function, and gives it in one unit.

mod length_percentage;
mod string;

pub use length_percentage::LengthPercentage;
pub(crate) use string::escaped;
pub use string::{ident, string};

use crate::javascript::number::js_trim;
use crate::values::evaluate::math::kind::Base;
use crate::values::evaluate::math::node::Node;
use crate::values::evaluate::math::{is_math, read_calculation, read_call, Asks, Names, Scope};
use crate::values::evaluate::{close_paren_of, name_end, Context};
use crate::values::units::{leading_number, Units};

const PERCENT: f64 = 100.0;
const TURN: f64 = 360.0;
const MILLISECONDS: f64 = 1000.0;
const ZERO: &str = "0";

/// The widths `thin`, `medium` and `thick` name, in CSS pixels.
const LINE_WIDTHS: [(&str, f64); 3] = [("thin", 1.0), ("medium", 3.0), ("thick", 5.0)];

/// One number with its unit, or one math function; `None` for anything else.
pub(crate) fn quantity(text: &str) -> Option<Node> {
    quantity_with(text, &[])
}

/// A [`quantity`] that may be, or work with, the numbers `names` stand for.
pub(crate) fn quantity_with(text: &str, names: Names<'_>) -> Option<Node> {
    let context = Context::default();
    let scope = Scope {
        context: &context,
        names,
        asks: None,
    };
    quantity_in(text, scope)
}

fn quantity_in(text: &str, scope: Scope<'_>) -> Option<Node> {
    let text = js_trim(text);
    let names = scope.names;
    if let Some((_, length)) = leading_number(text) {
        let unit = text.get(length..)?;
        let is_whole = unit == "%" || unit.bytes().all(|byte| byte.is_ascii_alphabetic());
        return is_whole.then(|| read_calculation(text, scope)).flatten();
    }

    let open = name_end(text);
    let name = text.get(..open)?.to_ascii_lowercase();
    if let Some((_, amount)) = names.iter().find(|(found, _)| *found == name) {
        return (open == text.len()).then(|| Node::number(*amount));
    }

    let is_whole = close_paren_of(text, open) + 1 == text.len();
    let is_function = is_whole && (scope.asks.is_some() || is_math(&name));
    if !is_function {
        return None;
    }

    read_call(&name, text.get(open + 1..text.len() - 1)?, scope)
}

fn amount(text: &str, base: Option<Base>) -> Option<f64> {
    quantity(text)?.amount_in(base)
}

fn is_zero(text: &str) -> bool {
    js_trim(text) == ZERO
}

/// A number without a unit: `1.5`.
pub fn number(text: &str) -> Option<f64> {
    amount(text, None)
}

/// A whole number, written without a point or an exponent: `-2`. A calculation is rounded before a
/// property reads it.
pub fn integer(text: &str) -> Option<f64> {
    let digits = js_trim(text);
    let digits = digits.strip_prefix(['+', '-']).unwrap_or(digits);
    let is_integer = !digits.is_empty() && digits.bytes().all(|byte| byte.is_ascii_digit());
    is_integer.then(|| number(text)).flatten()
}

/// The amount of a percentage: `50%` is 50.
pub fn percentage(text: &str) -> Option<f64> {
    amount(text, Some(Base::Percent))
}

/// A number, or a percentage as the number it is a share of 1: `50%` is 0.5.
pub fn number_or_percentage(text: &str) -> Option<f64> {
    let quantity = quantity(text)?;
    let share = || quantity.amount_in(Some(Base::Percent));
    quantity
        .amount_in(None)
        .or_else(|| share().map(|share| share / PERCENT))
}

/// A length in CSS pixels: `0`, or a number of any unit that does not depend on the element.
pub fn length(text: &str) -> Option<f64> {
    if is_zero(text) {
        return Some(0.0);
    }

    amount(text, Some(Base::Length))
}

/// A length whose relative units stand for what `units` says.
pub(crate) fn length_in(text: &str, units: &Units) -> Option<f64> {
    if is_zero(text) {
        return Some(0.0);
    }

    let context = Context {
        units: Some(units),
        ..Context::default()
    };
    let scope = Scope {
        context: &context,
        names: &[],
        asks: None,
    };
    quantity_in(text, scope)?.amount_in(Some(Base::Length))
}

/// The width of a line in CSS pixels: `thin`, `medium`, `thick`, or a length of zero or more.
pub fn line_width(text: &str) -> Option<f64> {
    let named = LINE_WIDTHS
        .iter()
        .find(|(name, _)| js_trim(text).eq_ignore_ascii_case(name))
        .map(|(_, width)| *width);
    named.or_else(|| length(text).filter(|width| *width >= 0.0))
}

/// A length, a percentage, or a calculation of both.
pub fn length_percentage(text: &str) -> Option<LengthPercentage> {
    if is_zero(text) {
        return Some(LengthPercentage::from_pixels(0.0));
    }

    LengthPercentage::from_node(quantity(text)?)
}

/// A [`length_percentage`] that may also use the functions `asks` reads.
pub fn length_percentage_asking(text: &str, asks: Asks) -> Option<LengthPercentage> {
    if is_zero(text) {
        return Some(LengthPercentage::from_pixels(0.0));
    }

    let context = Context::default();
    let scope = Scope {
        context: &context,
        names: &[],
        asks: Some(asks),
    };
    LengthPercentage::from_node(quantity_in(text, scope)?)
}

/// An angle in degrees: `90deg`, `0.25turn`, or `0`.
pub fn angle(text: &str) -> Option<f64> {
    if is_zero(text) {
        return Some(0.0);
    }

    amount(text, Some(Base::Angle))
}

/// An angle in degrees, a percentage as that share of a full turn.
pub fn angle_percentage(text: &str) -> Option<f64> {
    if is_zero(text) {
        return Some(0.0);
    }

    quantity(text)?
        .with_whole(TURN, Base::Angle)?
        .amount_in(Some(Base::Angle))
}

/// A time in milliseconds: `0.2s`, `200ms`.
pub fn time(text: &str) -> Option<f64> {
    amount(text, Some(Base::Time)).map(|seconds| seconds * MILLISECONDS)
}

/// A resolution in device pixels per CSS pixel: `2dppx`, `2x`, `192dpi`.
pub fn resolution(text: &str) -> Option<f64> {
    amount(text, Some(Base::Resolution))
}

/// The amount of a flexible length: `2fr` is 2.
pub fn flex(text: &str) -> Option<f64> {
    amount(text, Some(Base::Flex))
}

/// A ratio, `16 / 9` or `1.5`; one with a zero in it is not finite, or zero.
pub fn ratio(text: &str) -> Option<f64> {
    let mut depth = 0_i32;
    let slash = text.bytes().position(|byte| {
        match byte {
            b'(' => depth += 1,
            b')' => depth -= 1,
            _ => {}
        }

        byte == b'/' && depth == 0
    });
    let Some(slash) = slash else {
        return number(text).filter(|top| *top >= 0.0);
    };
    let top = number(text.get(..slash)?)?;
    let bottom = number(text.get(slash + 1..)?)?;
    let is_usable = top >= 0.0 && bottom >= 0.0;
    is_usable.then_some(top / bottom)
}

#[cfg(test)]
mod tests {
    use super::*;

    use crate::javascript::number::format_number;

    type Reader = fn(&str) -> Option<f64>;

    fn all_are(cases: &[(Reader, &str, Option<&str>)]) {
        for (read, written, expected) in cases {
            assert_eq!(
                read(written).map(format_number).as_deref(),
                *expected,
                "{written}"
            );
        }
    }

    #[test]
    fn reads_numbers_and_shares() {
        all_are(&[
            (number, "1.5", Some("1.5")),
            (number, "calc(1 / 4)", Some("0.25")),
            (number, "1px", None),
            (number, "1 2", None),
            (integer, "-2", Some("-2")),
            (integer, "2.0", None),
            (percentage, "12.5%", Some("12.5")),
            (number_or_percentage, "50%", Some("0.5")),
            (ratio, "16 / 8", Some("2")),
            (ratio, "calc(4 / 2) / 1", Some("2")),
            (ratio, "-1", None),
        ]);
    }

    #[test]
    fn reads_each_unit_in_one() {
        all_are(&[
            (length, "1in", Some("96")),
            (length, "1em", None),
            (length, "+1e1px", Some("10")),
            (line_width, "Medium", Some("3")),
            (line_width, "-1px", None),
            (angle, "0.5turn", Some("180")),
            (angle, "90", None),
            (angle_percentage, "calc(25% + 10deg)", Some("100")),
            (time, "0.2s", Some("200")),
            (resolution, "192dpi", Some("2")),
            (flex, "2fr", Some("2")),
        ]);
    }
}
