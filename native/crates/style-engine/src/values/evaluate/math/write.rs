//! A calculation as text again: an amount in its unit, or what is left of the calculation.

use crate::javascript::number::{format_number, js_round};
use crate::values::evaluate::math::function::Function;
use crate::values::evaluate::math::kind::{Base, Kind};
use crate::values::evaluate::math::node::Node;

// A length is painted in pixels, where a thousandth is never seen; a share of a color or of a turn
// needs more.
const LENGTH_PRECISION: f64 = 1000.0;
const PRECISION: f64 = 1_000_000.0;

/// The largest amount a result is written with, which every layout still adds up (2^25, as in
/// Chromium).
const MOST: f64 = 33_554_432.0;
/// The largest plain number, which an order or a z-index still holds.
const MOST_NUMBER: f64 = 2_147_483_647.0;

const HALF: f64 = 0.5;

/// How a result is brought into what a property takes: as on the web, a calculation is never out
/// of range, it is moved to the nearest value in it.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum Fit {
    /// As it was worked out.
    #[default]
    Exact,
    /// Numbers rounded, where only an integer will do.
    Whole,
    /// Nothing below zero.
    Positive,
    /// Whole, and nothing below zero.
    Count,
}

impl Fit {
    fn apply(self, amount: f64, is_number: bool) -> f64 {
        let is_whole = is_number && matches!(self, Self::Whole | Self::Count);
        let whole = if is_whole {
            (amount + HALF).floor()
        } else {
            amount
        };
        if matches!(self, Self::Positive | Self::Count) {
            whole.max(0.0)
        } else {
            whole
        }
    }
}

fn written(amount: f64, base: Option<Base>) -> String {
    let (precision, most) = match base {
        Some(Base::Length) => (LENGTH_PRECISION, MOST),
        Some(_) => (PRECISION, MOST),
        None => (PRECISION, MOST_NUMBER),
    };
    let finite = if amount.is_nan() {
        0.0
    } else {
        amount.clamp(-most, most)
    };
    let number = format_number(js_round(finite * precision) / precision);
    format!("{number}{}", base.map_or("", Base::unit))
}

fn value_text(amount: f64, kind: Kind, fit: Fit) -> Option<String> {
    if kind.is_number() {
        return Some(written(fit.apply(amount, true), None));
    }

    let base = kind.base()?;
    Some(written(fit.apply(amount, false), Some(base)))
}

fn sum_text(terms: &[Node]) -> Option<String> {
    let mut out = String::new();
    for term in terms {
        let is_first = out.is_empty();
        let (sign, term) = match term {
            Node::Value { amount, kind } if !is_first && *amount < 0.0 => (
                " - ",
                Node::Value {
                    amount: -amount,
                    kind: *kind,
                },
            ),
            other => (" + ", other.clone()),
        };
        if !is_first {
            out.push_str(sign);
        }

        out.push_str(&inner_text(&term)?);
    }

    Some(out)
}

fn call_text(function: Function, arguments: &[Node]) -> Option<String> {
    let strategy = match function {
        Function::Round(strategy) => Some(strategy.name().to_owned()),
        _ => None,
    };
    let written = arguments.iter().map(|argument| match argument {
        Node::Sum(terms) => sum_text(terms),
        other => inner_text(other),
    });
    let parts: Vec<String> = strategy
        .into_iter()
        .map(Some)
        .chain(written)
        .collect::<Option<_>>()?;
    Some(format!("{}({})", function.name(), parts.join(", ")))
}

// A part of a calculation, in parentheses where it has terms of its own.
fn inner_text(node: &Node) -> Option<String> {
    match node {
        Node::Value { amount, kind } => value_text(*amount, *kind, Fit::Exact),
        Node::Sum(terms) => sum_text(terms).map(|text| format!("({text})")),
        Node::Product(factors) => product_text(factors),
        Node::Invert(inner) => inner_text(inner).map(|text| format!("1 / {text}")),
        Node::Call(function, arguments) => call_text(*function, arguments),
        Node::Asked(text) => Some(text.clone()),
    }
}

fn product_text(factors: &[Node]) -> Option<String> {
    let mut out = String::new();
    for factor in factors {
        let is_first = out.is_empty();
        let (operator, factor) = match factor {
            Node::Invert(inner) if !is_first => (" / ", inner.as_ref().clone()),
            Node::Value { amount, kind } if !is_first && kind.inverse().base().is_some() => (
                " / ",
                Node::Value {
                    amount: 1.0 / amount,
                    kind: kind.inverse(),
                },
            ),
            other => (" * ", other.clone()),
        };
        if !is_first {
            out.push_str(operator);
        }

        out.push_str(&inner_text(&factor)?);
    }

    Some(out)
}

/// The calculation as the text a property reads, `None` for a result no property has, such as a
/// square of a length.
pub(crate) fn text_of(node: &Node, fit: Fit) -> Option<String> {
    let kind = node.kind()?;
    let has_unit = kind.is_number() || kind.base().is_some();
    if !has_unit {
        return None;
    }

    match node {
        Node::Value { amount, kind } => value_text(*amount, *kind, fit),
        Node::Sum(terms) => sum_text(terms).map(|text| format!("calc({text})")),
        Node::Call(function, arguments) => call_text(*function, arguments),
        Node::Asked(text) => Some(text.clone()),
        other => inner_text(other).map(|text| format!("calc({text})")),
    }
}
