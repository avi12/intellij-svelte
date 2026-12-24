//! Times and easing functions. The host reads an easing as words: the four numbers of a curve, or
//! `steps` and `linear` with what they take.

use crate::javascript::number::{format_number, js_trim};
use crate::values::evaluate::top_level_arguments;
use crate::values::read::{integer, number, percentage, time};
use crate::values::value::split_value;

const PERCENT: f64 = 100.0;
const STEPS: &str = "steps";
const LINEAR: &str = "linear";
const JUMP_NONE: &str = "jump-none";
const JUMP_END: &str = "jump-end";
const CURVES: [(&str, [f64; 4]); 5] = [
    (LINEAR, [0.0, 0.0, 1.0, 1.0]),
    ("ease", [0.25, 0.1, 0.25, 1.0]),
    ("ease-in", [0.42, 0.0, 1.0, 1.0]),
    ("ease-out", [0.0, 0.0, 0.58, 1.0]),
    ("ease-in-out", [0.42, 0.0, 0.58, 1.0]),
];
const DEFAULT_CURVE: [f64; 4] = [0.25, 0.1, 0.25, 1.0];
const STEP_KEYWORDS: [(&str, &str); 2] = [("step-start", "jump-start"), ("step-end", JUMP_END)];
const JUMPS: [(&str, &str); 6] = [
    ("start", "jump-start"),
    ("end", JUMP_END),
    ("jump-start", "jump-start"),
    (JUMP_END, JUMP_END),
    (JUMP_NONE, JUMP_NONE),
    ("jump-both", "jump-both"),
];

/// A time in milliseconds, `None` for any other text.
pub(crate) fn milliseconds(text: &str) -> Option<f64> {
    time(&js_trim(text).to_lowercase())
}

fn words(numbers: &[f64]) -> Vec<String> {
    numbers.iter().copied().map(format_number).collect()
}

/// `ease`, what a change follows when nothing says otherwise.
pub(crate) fn default_easing() -> Vec<String> {
    words(&DEFAULT_CURVE)
}

/// Reads an easing function, `None` for any other text.
pub(crate) fn easing(text: &str) -> Option<Vec<String>> {
    let lower = js_trim(text).to_lowercase();
    if let Some((_, points)) = CURVES.iter().find(|(name, _)| *name == lower) {
        return Some(words(points));
    }

    if let Some((_, jump)) = STEP_KEYWORDS.iter().find(|(name, _)| *name == lower) {
        return Some(stepped(1.0, jump));
    }

    let (name, inner) = lower.strip_suffix(')')?.split_once('(')?;
    let arguments = top_level_arguments(inner);
    match name {
        "cubic-bezier" => curve(&arguments),
        STEPS => steps(&arguments),
        LINEAR => linear(&arguments),
        _ => None,
    }
}

// The times of a curve's two points stay between its ends; its progress may leave them.
fn curve(arguments: &[&str]) -> Option<Vec<String>> {
    let points = arguments
        .iter()
        .map(|argument| number(argument))
        .collect::<Option<Vec<_>>>()?;
    let [first, _, second, _] = points.as_slice() else {
        return None;
    };
    let is_curve = [first, second]
        .iter()
        .all(|moment| (0.0..=1.0).contains(*moment));
    is_curve.then(|| words(&points))
}

fn stepped(count: f64, jump: &str) -> Vec<String> {
    vec![STEPS.to_owned(), format_number(count), jump.to_owned()]
}

fn steps(arguments: &[&str]) -> Option<Vec<String>> {
    let (count, jump) = match arguments {
        [count] => (count, JUMP_END),
        [count, jump] => (count, JUMPS.iter().find(|(name, _)| name == jump)?.1),
        _ => return None,
    };
    let count = integer(count)?;
    // `jump-none` holds both ends, so it needs two of them
    let is_holding_both = jump == JUMP_NONE;
    let least = if is_holding_both { 2.0 } else { 1.0 };
    (count >= least).then(|| stepped(count, jump))
}

struct Stop {
    input: Option<f64>,
    output: f64,
}

// `0.5 25% 75%`: an output, and the one or two times it is at.
fn stops_of(argument: &str) -> Option<Vec<Stop>> {
    let mut output = None;
    let mut inputs = Vec::new();
    for word in split_value(argument) {
        if let Some(share) = percentage(&word) {
            inputs.push(share / PERCENT);
        } else if output.is_none() {
            output = Some(number(&word)?);
        } else {
            return None;
        }
    }

    let output = output?;
    match inputs.as_slice() {
        [] => Some(vec![Stop {
            input: None,
            output,
        }]),
        [_] | [_, _] => Some(
            inputs
                .into_iter()
                .map(|input| Stop {
                    input: Some(input),
                    output,
                })
                .collect(),
        ),
        _ => None,
    }
}

// Times never go back, and one left out sits evenly between those around it.
fn spread(stops: &mut [Stop]) {
    if let Some(first) = stops.first_mut() {
        first.input.get_or_insert(0.0);
    }

    if let Some(last) = stops.last_mut() {
        last.input.get_or_insert(1.0);
    }

    let mut latest = f64::NEG_INFINITY;
    for input in stops.iter_mut().filter_map(|stop| stop.input.as_mut()) {
        latest = latest.max(*input);
        *input = latest;
    }

    let mut before = 0.0;
    let mut open = 0.0;
    let mut gaps = Vec::new();
    for stop in stops.iter() {
        let Some(input) = stop.input else {
            open += 1.0;
            continue;
        };
        gaps.push((before, (input - before) / (open + 1.0)));
        before = input;
        open = 0.0;
    }

    let mut gaps = gaps.into_iter();
    let mut gap = gaps.next();
    let mut place = 0.0;
    for stop in stops {
        if stop.input.is_some() {
            gap = gaps.next();
            place = 0.0;
        } else if let Some((from, step)) = gap {
            place += 1.0;
            stop.input = Some(from + step * place);
        }
    }
}

fn linear(arguments: &[&str]) -> Option<Vec<String>> {
    let mut stops = Vec::new();
    for argument in arguments {
        stops.extend(stops_of(argument)?);
    }

    spread(&mut stops);
    let mut written = vec![LINEAR.to_owned()];
    for Stop { input, output } in stops {
        written.push(format!(
            "{}:{}",
            format_number(input?),
            format_number(output)
        ));
    }

    Some(written)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn written(text: &str) -> Option<String> {
        easing(text).map(|words| words.join(" "))
    }

    #[test]
    fn reads_every_easing_function() {
        let cases = [
            ("linear", "0 0 1 1"),
            ("cubic-bezier(.68, -.55, .27, 1.55)", "0.68 -0.55 0.27 1.55"),
            ("Step-Start", "steps 1 jump-start"),
            ("steps(4)", "steps 4 jump-end"),
            ("steps(3, start)", "steps 3 jump-start"),
            ("steps(2, jump-none)", "steps 2 jump-none"),
            ("linear(0, 1)", "linear 0:0 1:1"),
            ("linear(0, 0.25, 1)", "linear 0:0 0.5:0.25 1:1"),
            (
                "linear(0, .5 25% 75%, 1)",
                "linear 0:0 0.25:0.5 0.75:0.5 1:1",
            ),
            ("linear(0 20%, 0.5 10%, 1)", "linear 0.2:0 0.2:0.5 1:1"),
            (
                "linear(0, 0.1, 0.2, 1)",
                "linear 0:0 0.3333333333333333:0.1 0.6666666666666666:0.2 1:1",
            ),
        ];
        for (text, expected) in cases {
            assert_eq!(written(text).as_deref(), Some(expected), "{text}");
        }
    }

    #[test]
    fn refuses_what_is_no_easing() {
        for text in [
            "sideways",
            "cubic-bezier(2, 0, 1, 1)",
            "cubic-bezier(0, 0, 1)",
            "steps(0)",
            "steps(1, jump-none)",
            "steps(1.5)",
            "linear()",
            "linear(10%)",
        ] {
            assert_eq!(written(text), None, "{text}");
        }
    }

    #[test]
    fn reads_times_in_both_units() {
        assert_eq!(milliseconds("1.5s"), Some(1500.0));
        assert_eq!(milliseconds("-20MS"), Some(-20.0));
        assert_eq!(milliseconds("3"), None);
    }
}
