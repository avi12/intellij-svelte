//! The math functions that are a calculation of others: `clamp()`, `progress()`, `calc-mix()` and
//! `random()`. Written out, they work on what is not known yet too.

use crate::javascript::number::is_js_space;
use crate::values::evaluate::math::function::{Function, Strategy};
use crate::values::evaluate::math::kind::Base;
use crate::values::evaluate::math::node::{call, invert, product, sum, Node};
use crate::values::evaluate::shares::normalized;

const NO_LIMIT: &str = "none";
const NO_CLAMP: &str = "no-clamp";
const PERCENT: f64 = 100.0;
// The share of a step within which the last one counts as the end (CSS Values 5, 9.3).
const STEP_TOLERANCE: f64 = 1000.0;

type Read<'a> = &'a dyn Fn(&str) -> Option<Node>;

/// The calculation a function stands for, by its name; `share` is what `random()` drew.
pub(crate) fn composed(
    name: &str,
    share: Option<f64>,
    arguments: &[&str],
    read: Read<'_>,
) -> Option<Node> {
    match name {
        "clamp" => clamp(arguments, read),
        "progress" => progress(arguments, read),
        "calc-mix" => mix(arguments, read),
        "random" => random(share?, arguments, read),
        _ => None,
    }
}

fn difference(first: Node, second: Node) -> Option<Node> {
    sum(vec![first, second.negated()?])
}

fn clamp(arguments: &[&str], read: Read<'_>) -> Option<Node> {
    let [low, preferred, high] = arguments else {
        return None;
    };
    let is_limit = |text: &str| !text.eq_ignore_ascii_case(NO_LIMIT);
    let mut found = read(preferred)?;
    if is_limit(high) {
        found = call(Function::Min, vec![found, read(high)?])?;
    }

    if is_limit(low) {
        found = call(Function::Max, vec![read(low)?, found])?;
    }

    Some(found)
}

fn progress(arguments: &[&str], read: Read<'_>) -> Option<Node> {
    let [value, start, end] = arguments else {
        return None;
    };
    let has_limits = !value.to_ascii_lowercase().starts_with(NO_CLAMP);
    let value = read(if has_limits {
        value
    } else {
        value.get(NO_CLAMP.len()..)?
    })?;
    let start = read(start)?;
    let done = difference(value, start.clone())?;
    let whole = difference(read(end)?, start)?;
    done.kind()?.common(whole.kind()?)?;
    if let (Node::Value { amount, .. }, Node::Value { amount: whole, .. }) = (&done, &whole) {
        let is_empty = *whole == 0.0;
        if is_empty {
            let is_still = has_limits || *amount == 0.0;
            return Some(Node::number(if is_still {
                0.0
            } else {
                f64::INFINITY.copysign(*amount)
            }));
        }
    }

    let share = product(vec![done, invert(whole)?])?;
    if !has_limits {
        return Some(share);
    }

    let upper = call(Function::Min, vec![share, Node::number(1.0)])?;
    call(Function::Max, vec![Node::number(0.0), upper])
}

// `10px 30%`: the calculation and its weight, which ends in `%` after a space or a parenthesis.
fn weighted(text: &str, read: Read<'_>) -> Option<(Node, Option<f64>)> {
    if let Some(whole) = read(text) {
        return Some((whole, None));
    }

    let (index, _) = text
        .char_indices()
        .rev()
        .find(|(_, character)| is_js_space(*character))?;
    let weight = read(text.get(index..)?)?.amount_in(Some(Base::Percent))?;
    Some((read(text.get(..index)?)?, Some(weight)))
}

fn mix(arguments: &[&str], read: Read<'_>) -> Option<Node> {
    let items = arguments
        .iter()
        .map(|text| weighted(text, read))
        .collect::<Option<Vec<_>>>()?;
    let weights: Vec<Option<f64>> = items.iter().map(|(_, weight)| *weight).collect();
    let (weights, leftover) = normalized(&weights)?;
    let kept = 1.0 - leftover;
    let terms = items
        .into_iter()
        .zip(weights)
        .map(|((node, _), weight)| product(vec![Node::number(weight * kept / PERCENT), node]))
        .collect::<Option<Vec<_>>>()?;
    sum(terms)
}

fn random(share: f64, arguments: &[&str], read: Read<'_>) -> Option<Node> {
    let (low, high, step) = match arguments {
        [low, high] => (read(low)?, read(high)?, None),
        [low, high, step] => (read(low)?, read(high)?, Some(read(step)?)),
        _ => return None,
    };
    let span = call(
        Function::Max,
        vec![
            difference(low.clone(), low.clone())?,
            difference(high, low.clone())?,
        ],
    )?;
    let Some(step) = step.filter(is_step) else {
        return sum(vec![low, product(vec![Node::number(share), span])?]);
    };

    let count = product(vec![span.clone(), invert(step.clone())?])?;
    if let Some(count) = count.amount_in(None) {
        let is_single = count.is_nan();
        if is_single {
            return Some(low);
        }

        let last = (count + 1.0 / STEP_TOLERANCE).floor();
        let index = (share * (last + 1.0)).floor();
        let is_near = last > 0.0 && (count - last).abs() <= 1.0 / STEP_TOLERANCE;
        let is_end = index >= last && is_near;
        let moved = if is_end {
            span
        } else {
            product(vec![Node::number(index), step])?
        };
        return sum(vec![low, moved]);
    }

    let whole = |node: Node| {
        call(
            Function::Round(Strategy::Lower),
            vec![node, Node::number(1.0)],
        )
    };
    let choices = sum(vec![whole(count)?, Node::number(1.0)])?;
    let index = whole(product(vec![Node::number(share), choices])?)?;
    sum(vec![low, product(vec![index, step])?])
}

// A step of zero or less is as if there were none.
fn is_step(step: &Node) -> bool {
    match step {
        Node::Value { amount, .. } => *amount > 0.0,
        _ => true,
    }
}
