//! `flex` and its longhands, and which way a flex panel runs and wraps.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::number;
use crate::values::translate::layout::sizes::basis;
use crate::values::translate::{keyword, single};
use crate::values::value::split_value;
use crate::values::Translation;

/// The values of `flex-direction`.
pub(crate) const DIRECTIONS: &[&str] = &["row", "row-reverse", "column", "column-reverse"];

const NOWRAP: &str = "nowrap";
const WRAP: &str = "wrap";
const WRAP_REVERSE: &str = "wrap-reverse";
const BALANCE: &str = "balance";

/// The basis of `flex: 1`, as CSS has it: a share, so a panel that is as long as its content asks
/// its children for theirs.
const NO_BASIS: &str = "0%";
const MAX_FLOW_WORDS: usize = 3;

/// The parts of the `flex` shorthand.
struct Flex {
    grow: f64,
    shrink: f64,
    basis: WireValue,
}

impl Flex {
    fn starting_at(grow: f64, shrink: f64, basis: WireValue) -> Self {
        Self {
            grow,
            shrink,
            basis,
        }
    }

    // One or two factors beside each other, and a basis before or after them
    fn read(value: &str) -> Option<Self> {
        let lower = js_trim(value).to_lowercase();
        match lower.as_str() {
            "none" => return Some(Self::starting_at(0.0, 0.0, WireValue::Null)),
            "auto" => return Some(Self::starting_at(1.0, 1.0, WireValue::Null)),
            _ => {}
        }

        let words = split_value(&lower);
        let mut factors: Vec<f64> = Vec::new();
        let mut size = None;
        let mut is_together = true;
        for (i_word, word) in words.iter().enumerate() {
            let is_open = factors.len() < 2 && is_together;
            if let Some(factor) = factor(word).filter(|_| is_open) {
                factors.push(factor);
                continue;
            }

            let is_second = size.is_some();
            if is_second {
                return None;
            }

            size = Some(basis(word)?);
            is_together = i_word == 0;
        }

        let is_empty = factors.is_empty() && size.is_none();
        if is_empty {
            return None;
        }

        Some(Self::starting_at(
            factors.first().copied().unwrap_or(1.0),
            factors.get(1).copied().unwrap_or(1.0),
            size.unwrap_or_else(|| WireValue::Text(NO_BASIS.to_owned())),
        ))
    }
}

fn factor(text: &str) -> Option<f64> {
    number(text).filter(|factor| *factor >= 0.0)
}

fn factor_refusal(value: &str) -> String {
    format!("\"{value}\" is not supported (supported: a number of 0 or more)")
}

/// `flex-grow`: the share of the spare space.
pub(crate) fn flex_grow(value: &str) -> Translation {
    let written = js_trim(value).to_lowercase();
    let grow = match written.as_str() {
        "none" => Some(0.0),
        "auto" => Some(1.0),
        other => factor(other),
    };
    let grow = grow.ok_or_else(|| factor_refusal(value))?;
    single(wire::FLEX_GROW, WireValue::Number(grow))
}

/// `flex-shrink`: how much of a shortfall the item gives up; 0 keeps its size.
pub(crate) fn flex_shrink(value: &str) -> Translation {
    let shrink = factor(value).ok_or_else(|| factor_refusal(value))?;
    single(wire::FLEX_SHRINK, WireValue::Number(shrink))
}

/// `flex`: the grow, the shrink and the basis.
pub(crate) fn flex(value: &str) -> Translation {
    let Some(flex) = Flex::read(value) else {
        return Err(format!(
            "\"{value}\" is not supported (supported: a number, \"none\", \"auto\", or \"<grow> <shrink> <basis>\")"
        ));
    };
    let mut object = JsObject::new();
    object.insert(wire::FLEX_GROW, WireValue::Number(flex.grow));
    object.insert(wire::FLEX_SHRINK, WireValue::Number(flex.shrink));
    object.insert(wire::FLEX_BASIS, flex.basis);
    Ok(object)
}

// `nowrap`, or `wrap`/`wrap-reverse` with `balance`, which wraps by itself
fn wrap_of(words: &[&str]) -> Option<&'static str> {
    match words {
        [NOWRAP] => Some(NOWRAP),
        [WRAP] => Some(WRAP),
        [WRAP_REVERSE] => Some(WRAP_REVERSE),
        [BALANCE] | [WRAP, BALANCE] | [BALANCE, WRAP] => Some(BALANCE),
        [WRAP_REVERSE, BALANCE] | [BALANCE, WRAP_REVERSE] => Some("wrap-reverse balance"),
        _ => None,
    }
}

/// `flex-wrap`.
pub(crate) fn flex_wrap(value: &str) -> Translation {
    let words = split_value(&value.to_lowercase());
    let words: Vec<&str> = words.iter().map(String::as_str).collect();
    let wrap = wrap_of(&words).ok_or_else(|| {
        format!("\"{value}\" is not supported (supported: nowrap, wrap, wrap-reverse, balance)")
    })?;
    single(wire::FLEX_WRAP, WireValue::Text(wrap.to_owned()))
}

/// `flex-direction`.
pub(crate) fn flex_direction(value: &str) -> Translation {
    keyword(DIRECTIONS, wire::FLEX_DIRECTION, value)
}

/// `flex-flow`: a direction, a wrap, or both.
pub(crate) fn flex_flow(value: &str) -> Translation {
    let words = split_value(&value.to_lowercase());
    let (directions, wraps): (Vec<&str>, Vec<&str>) = words
        .iter()
        .map(String::as_str)
        .partition(|word| DIRECTIONS.contains(word));
    let is_count_valid = (1..=MAX_FLOW_WORDS).contains(&words.len()) && directions.len() <= 1;
    if !is_count_valid {
        return Err(format!("\"{value}\" is not a direction and a wrap"));
    }

    let mut object = JsObject::new();
    if let [direction] = directions.as_slice() {
        object.assign(&flex_direction(direction)?);
    }

    if !wraps.is_empty() {
        object.assign(&flex_wrap(&wraps.join(" "))?);
    }

    Ok(object)
}
