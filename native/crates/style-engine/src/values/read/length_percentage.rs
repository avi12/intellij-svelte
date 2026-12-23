//! A length that may be a share of something only the host knows, and how it is sent there.

use std::fmt;

use crate::javascript::number::{format_number, js_round};
use crate::javascript::object::WireValue;
use crate::values::evaluate::math::function::{Function, Strategy};
use crate::values::evaluate::math::kind::Base;
use crate::values::evaluate::math::node::{sum, Node};

const PRECISION: f64 = 1_000_000.0;
const LENGTH_PRECISION: f64 = 1000.0;

/// A `<length-percentage>`: pixels, a percentage, or a calculation of both.
#[derive(Debug, Clone, PartialEq)]
pub struct LengthPercentage(Node);

impl LengthPercentage {
    pub(crate) fn from_node(node: Node) -> Option<Self> {
        let is_length = node.kind()?.hinted(Base::Length).base() == Some(Base::Length);
        is_length.then(|| Self(without_nothing(node)))
    }

    /// A length alone, in CSS pixels.
    pub fn from_pixels(pixels: f64) -> Self {
        Self(Node::amount(pixels, Base::Length))
    }

    /// The pixels, when no part of it is a percentage.
    pub fn pixels(&self) -> Option<f64> {
        self.0.amount_in(Some(Base::Length))
    }

    /// The percentage, when it is nothing else: `50%` is 50.
    pub fn percentage(&self) -> Option<f64> {
        self.0.amount_in(Some(Base::Percent))
    }

    /// The pixels it comes to when 100% is `whole` pixels.
    pub fn pixels_of(&self, whole: f64) -> Option<f64> {
        self.0
            .clone()
            .with_whole(whole, Base::Length)?
            .amount_in(Some(Base::Length))
    }

    /// Whether it is below zero whatever the percentage is of, which most sizes refuse.
    pub fn is_negative(&self) -> bool {
        matches!(self.0, Node::Value { amount, .. } if amount < 0.0)
    }

    /// The value as the host's `Length` reads it: a number of pixels, or the text of [`Display`].
    ///
    /// [`Display`]: fmt::Display
    pub fn to_wire(&self) -> WireValue {
        match self.pixels() {
            Some(pixels) => WireValue::Number(pixels),
            None => WireValue::Text(self.to_string()),
        }
    }
}

/// The one form the host reads: `12px`, `50%`, `calc(` with a sum of `<factor> * <length>` between
/// its parentheses, and functions of lengths such as `min(100%, 320px)`.
impl fmt::Display for LengthPercentage {
    fn fmt(&self, out: &mut fmt::Formatter<'_>) -> fmt::Result {
        out.write_str(&written(&self.0))
    }
}

// `100% - 0px` is 100%: pixels that came to nothing are left out of a sum.
fn without_nothing(node: Node) -> Node {
    let Node::Sum(terms) = &node else {
        return node;
    };
    let kept: Vec<Node> = terms
        .iter()
        .filter(|term| term.amount_in(Some(Base::Length)) != Some(0.0))
        .cloned()
        .collect();
    sum(kept).unwrap_or(node)
}

fn rounded(amount: f64, precision: f64) -> String {
    let finite = if amount.is_nan() { 0.0 } else { amount };
    let within = finite.clamp(-f64::from(i32::MAX), f64::from(i32::MAX));
    format_number(js_round(within * precision) / precision)
}

fn called(name: &str, parts: &[Node]) -> String {
    let parts: Vec<String> = parts.iter().map(written).collect();
    format!("{name}({})", parts.join(", "))
}

fn function_name(function: Function) -> &'static str {
    match function {
        Function::Round(Strategy::Nearest) => "round",
        Function::Round(Strategy::Higher) => "ceil",
        Function::Round(Strategy::Lower) => "floor",
        Function::Round(Strategy::ToZero) => "trunc",
        other => other.name(),
    }
}

// The terms of a sum: a share and a length on their own, and each other one with its factor.
fn sum_text(terms: &[Node]) -> String {
    let is_linear = terms.iter().all(|term| matches!(term, Node::Value { .. }));
    let mut parts: Vec<String> = terms
        .iter()
        .map(|term| match term {
            Node::Product(factors) => scaled(factors),
            other if is_linear => written(other),
            other => format!("1 * {}", written(other)),
        })
        .collect();
    // A percentage first, whatever order it was written in.
    parts.sort_by_key(|part| !(is_linear && part.ends_with('%')));
    format!("calc({})", parts.join(" + "))
}

fn scaled(factors: &[Node]) -> String {
    match factors {
        [factor, only] if factor.amount_in(None).is_some() => {
            format!("{} * {}", written(factor), written(only))
        }
        many => format!("1 * {}", called("mul", many)),
    }
}

fn written(node: &Node) -> String {
    match node {
        Node::Value { amount, kind } => match (kind.percents(), kind.is_number()) {
            (0, true) => rounded(*amount, PRECISION),
            (0, false) => format!("{}px", rounded(*amount, LENGTH_PRECISION)),
            (1, _) => format!("{}%", rounded(*amount, PRECISION)),
            _ => format!("inv({}%)", rounded(1.0 / amount, PRECISION)),
        },
        Node::Sum(terms) => sum_text(terms),
        Node::Product(factors) => format!("calc({})", scaled(factors)),
        Node::Invert(inner) => called("inv", std::slice::from_ref(inner)),
        Node::Call(function, arguments) => called(function_name(*function), arguments),
        Node::Asked(text) => text.clone(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::values::read::quantity;

    fn normal(text: &str) -> Option<String> {
        LengthPercentage::from_node(quantity(text)?).map(|length| length.to_string())
    }

    #[test]
    fn writes_lengths_and_percentages_in_one_form() {
        let cases = [
            ("-12.5px", "-12.5px"),
            ("50%", "50%"),
            ("calc(50% - 10px)", "calc(50% + -10px)"),
            ("calc(10px + 50%)", "calc(50% + 10px)"),
            ("calc(50% + 1px - 1px)", "50%"),
            ("calc((100% - 20px) / 2)", "calc(50% + -10px)"),
            ("calc(2 * 10px + 5px)", "25px"),
            ("min(100%, 320px)", "min(100%, 320px)"),
            ("min(10px, 4px)", "4px"),
            ("clamp(10px, 50%, 90px)", "max(10px, min(50%, 90px))"),
            ("clamp(none, 50%, 90px)", "min(50%, 90px)"),
            (
                "calc(min(100%, 20px) * 2 + 1px)",
                "calc(2 * min(100%, 20px) + 1 * 1px)",
            ),
            ("round(up, 50%, 10px)", "ceil(50%, 10px)"),
            (
                "calc(10px * sign(50% - 10px))",
                "calc(1 * mul(10px, sign(calc(50% + -10px))))",
            ),
        ];
        for (text, expected) in cases {
            assert_eq!(normal(text).as_deref(), Some(expected), "{text}");
        }
    }

    #[test]
    fn a_share_becomes_pixels_once_the_whole_is_known() {
        let length = LengthPercentage::from_node(quantity("min(50%, 90px)").unwrap()).unwrap();
        assert_eq!(length.pixels_of(100.0), Some(50.0));
        assert_eq!(length.pixels_of(400.0), Some(90.0));
        assert_eq!(
            quantity("calc(1px * 2px)").and_then(LengthPercentage::from_node),
            None
        );
        assert_eq!(
            quantity("calc(12)").and_then(LengthPercentage::from_node),
            None
        );
    }
}
