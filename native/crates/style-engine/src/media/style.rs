//! `style()`: what a container query, or an `if()`, asks of the style of an element.

use crate::javascript::number::{is_decimal, js_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::media::Comparison;
use crate::syntax::words;
use crate::values::properties::wide::{initial_of, WideKeyword};
use crate::values::units::{resolve_units, Units};
use crate::values::{evaluate_value, parse_color, property_of};

const CUSTOM_PREFIX: &str = "--";
const DEGREES_PER_GRADIAN: f64 = 0.9;
const DEGREES_PER_TURN: f64 = 360.0;
const DEGREES_PER_RADIAN: f64 = 180.0 / std::f64::consts::PI;
const PER_THOUSAND: f64 = 1000.0;
const DPI: f64 = 96.0;
const DPCM: f64 = DPI / 2.54;

/// What a number with a unit measures, so that only like is compared with like.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Measure {
    Number,
    Length,
    Percentage,
    Angle,
    Time,
    Frequency,
    Resolution,
}

// Every unit, what it measures and how many of the first unit of its kind it is.
const UNITS: [(&str, Measure, f64); 14] = [
    ("px", Measure::Length, 1.0),
    ("%", Measure::Percentage, 1.0),
    ("grad", Measure::Angle, DEGREES_PER_GRADIAN),
    ("deg", Measure::Angle, 1.0),
    ("turn", Measure::Angle, DEGREES_PER_TURN),
    ("rad", Measure::Angle, DEGREES_PER_RADIAN),
    ("ms", Measure::Time, 1.0),
    ("s", Measure::Time, PER_THOUSAND),
    ("khz", Measure::Frequency, PER_THOUSAND),
    ("hz", Measure::Frequency, 1.0),
    ("dppx", Measure::Resolution, 1.0),
    ("dpcm", Measure::Resolution, 1.0 / DPCM),
    ("dpi", Measure::Resolution, 1.0 / DPI),
    ("x", Measure::Resolution, 1.0),
];

/// The style a query is asked of.
pub(crate) struct StyleSource<'a> {
    /// The value of a custom property, its variables written in; `None` when it is not set.
    pub(crate) custom: &'a dyn Fn(&str) -> Option<String>,
    /// The style object; `None` where only custom properties can be asked.
    pub(crate) wire: Option<&'a JsObject>,
    /// What relative lengths count in.
    pub(crate) units: &'a Units,
    pub(crate) is_dark: bool,
}

/// One thing `style()` asks.
#[derive(Debug, Clone)]
pub(crate) enum StyleTest {
    /// A custom property is set.
    Set(String),
    /// A property has a value.
    Equal { property: String, value: String },
    /// Two or three values in an order.
    Range(Vec<String>, Vec<Comparison>),
}

fn measured(text: &str) -> Option<(f64, Measure)> {
    let lower = js_trim(text).to_ascii_lowercase();
    let is_number = |amount: &str| is_decimal(amount.trim_start_matches(['-', '+']), true);
    if is_number(&lower) {
        return Some((js_number(&lower), Measure::Number));
    }

    UNITS.iter().find_map(|(unit, measure, factor)| {
        let amount = lower
            .strip_suffix(unit)
            .filter(|amount| is_number(amount))?;
        Some((js_number(amount) * factor, *measure))
    })
}

impl StyleSource<'_> {
    fn worked_out(&self, value: &str) -> String {
        evaluate_value(&resolve_units(value, self.units), self.is_dark)
    }

    // An operand of a range: a custom property's value, or a value.
    fn number(&self, operand: &str) -> Option<(f64, Measure)> {
        let is_custom = operand.starts_with(CUSTOM_PREFIX);
        let written = if is_custom {
            (self.custom)(operand)?
        } else {
            operand.to_owned()
        };
        measured(&self.worked_out(&written))
    }

    fn has_custom(&self, name: &str, value: &str) -> bool {
        let found = (self.custom)(name);
        if let Some(keyword) = WideKeyword::of_value(value) {
            return keyword == WideKeyword::Initial && found.is_none();
        }

        let Some(found) = found else {
            return false;
        };
        let (left, right) = (self.worked_out(&found), self.worked_out(value));
        let is_same_text = words(&left) == words(&right);
        // Two ways to write one number or one color are equal too.
        is_same_text
            || measured(&left)
                .zip(measured(&right))
                .is_some_and(|(left, right)| left == right)
            || parse_color(&left).is_some_and(|left| Some(left) == parse_color(&right))
    }

    // Whether the property's keys hold what the value would write into them.
    fn has_value(&self, property: &str, value: &str) -> bool {
        let (Some(wire), Some(definition)) = (self.wire, property_of(property)) else {
            return false;
        };

        let held = |key: &str| wire.get(key).filter(|value| **value != WireValue::Null);
        if let Some(keyword) = WideKeyword::of_value(value) {
            let is_initial = keyword == WideKeyword::Initial;
            return is_initial
                && definition
                    .keys
                    .iter()
                    .all(|key| held(key).is_none() || held(key) == initial_of(key));
        }

        let Ok(wanted) = definition.translate(&self.worked_out(value)) else {
            return false;
        };
        let is_held = wanted.iter().all(|(key, value)| {
            let is_nothing = *value == WireValue::Null;
            if is_nothing {
                return held(key).is_none();
            }

            held(key).or_else(|| initial_of(key)) == Some(value)
        });
        is_held
    }
}

impl StyleTest {
    /// `property: value`; `None` for a property the engine does not know.
    pub(crate) fn equal(property: &str, value: &str) -> Option<Self> {
        let is_custom = property.starts_with(CUSTOM_PREFIX);
        let property = if is_custom {
            property.to_owned()
        } else {
            property.to_ascii_lowercase()
        };
        let is_known = is_custom || property_of(&property).is_some();
        let is_readable = is_known && !value.is_empty();
        is_readable.then(|| Self::Equal {
            property,
            value: value.to_owned(),
        })
    }

    pub(super) fn matches(&self, style: &StyleSource<'_>) -> bool {
        match self {
            Self::Set(name) => (style.custom)(name).is_some(),
            Self::Equal { property, value } => {
                if property.starts_with(CUSTOM_PREFIX) {
                    style.has_custom(property, value)
                } else {
                    style.has_value(property, value)
                }
            }
            Self::Range(operands, comparisons) => {
                let numbers: Option<Vec<(f64, Measure)>> = operands
                    .iter()
                    .map(|operand| style.number(operand))
                    .collect();
                let Some(numbers) = numbers else {
                    return false;
                };

                numbers
                    .iter()
                    .zip(numbers.iter().skip(1))
                    .zip(comparisons)
                    .all(|((left, right), comparison)| {
                        // A zero without a unit is a zero of any kind.
                        let is_zero =
                            |side: &(f64, Measure)| side.0 == 0.0 && side.1 == Measure::Number;
                        let is_alike = left.1 == right.1 || is_zero(left) || is_zero(right);
                        is_alike && comparison.holds(left.0, right.0)
                    })
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn measures_what_can_be_compared() {
        assert_eq!(measured("1turn"), measured("360deg"));
        assert_eq!(measured("1.5s"), measured("1500ms"));
        assert_eq!(measured("-2"), Some((-2.0, Measure::Number)));
        assert_ne!(measured("2px"), measured("2"));
        assert_eq!(measured("2em"), None);
        assert_eq!(measured("warm"), None);
    }
}
