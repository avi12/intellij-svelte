//! `calc()`, `min()`, `max()`, `clamp()`, `light-dark()` and `color-mix()`: the functions of a value
//! the engine works out before a property reads it.

mod color_mix;
mod expression;

use crate::javascript::number::js_extreme;
use crate::javascript::number::js_trim;
use crate::values::evaluate::color_mix::color_mix;
use crate::values::evaluate::expression::format_quantity;
use crate::values::evaluate::expression::quantity_of;
use crate::values::evaluate::expression::Quantity;

const CALLS: [&str; 6] = ["calc", "min", "max", "clamp", "light-dark", "color-mix"];

const HELD: char = '\u{1}';

const PRECISION: f64 = 1000.0;

const HALF: f64 = 50.0;

const FULL_PERCENT: f64 = 100.0;

const BYTE: f64 = 255.0;

const CLAMP_ARGUMENTS: usize = 3;

const COLOR_CHANNELS: usize = 3;

const PIXEL_UNIT: &str = "px";

/// The index of the `)` that closes the `(` at `open`, or the text's length.
pub(crate) fn close_paren_of(text: &str, open: usize) -> usize {
    let mut depth = 0_i32;
    for (index, byte) in text.bytes().enumerate().skip(open) {
        let is_open = byte == b'(';
        if is_open {
            depth += 1;
        }

        let is_close = byte == b')';
        if is_close {
            depth -= 1;
        }

        let is_balanced = depth == 0;
        if is_balanced {
            return index;
        }
    }

    text.len()
}

/// Splits at the commas outside parentheses, each part trimmed, empty parts kept.
pub(crate) fn top_level_arguments(text: &str) -> Vec<&str> {
    let mut parts = Vec::new();
    let mut depth = 0_i32;
    let mut start = 0;
    for (i_byte, byte) in text.bytes().enumerate() {
        let is_open = byte == b'(';
        if is_open {
            depth += 1;
        }

        let is_close = byte == b')';
        if is_close {
            depth -= 1;
        }

        let is_separator = byte == b',' && depth == 0;
        if is_separator {
            parts.push(js_trim(text.get(start..i_byte).unwrap_or("")));
            start = i_byte + 1;
        }
    }

    parts.push(js_trim(text.get(start..).unwrap_or("")));
    parts
}

fn call_result(name: &str, inner: &str, is_dark: bool) -> Option<String> {
    let parts = top_level_arguments(inner);
    match name {
        "light-dark" => {
            return parts
                .get(usize::from(is_dark))
                .map(|part| (*part).to_owned())
        }
        "color-mix" => return color_mix(&parts),
        "calc" => return quantity_of(inner).map(|quantity| format_quantity(&quantity)),
        _ => {}
    }

    let quantities = parts
        .iter()
        .map(|part| quantity_of(part))
        .collect::<Option<Vec<_>>>()?;
    let first = quantities.first()?;
    let is_same_unit = quantities
        .iter()
        .all(|quantity| quantity.unit == first.unit);
    let is_unusable = !is_same_unit || (name == "clamp" && quantities.len() != CLAMP_ARGUMENTS);
    if is_unusable {
        return None;
    }

    let amounts: Vec<f64> = quantities.iter().map(|quantity| quantity.amount).collect();
    let amount = match amounts.as_slice() {
        [low, preferred, high] if name == "clamp" => {
            js_extreme(&[*low, js_extreme(&[*preferred, *high], false)], true)
        }
        _ => js_extreme(&amounts, name != "min"),
    };
    Some(format_quantity(&Quantity {
        amount,
        unit: first.unit.clone(),
    }))
}

// The last call in the text (the innermost of nested ones): its start, name and the `(` it opens.
fn last_call(text: &str) -> Option<(usize, &'static str)> {
    let bytes = text.as_bytes();
    let mut found = None;
    let mut index = 0;
    loop {
        let is_inside = index < bytes.len();
        if !is_inside {
            break;
        }

        let is_start = index == 0
            || bytes.get(index - 1).is_none_or(|before| {
                !(before.is_ascii_alphanumeric() || *before == b'_' || *before == b'-')
            });
        let name = is_start
            .then(|| {
                let rest = text.get(index..)?;
                CALLS.iter().find(|name| {
                    rest.strip_prefix(**name)
                        .is_some_and(|after| after.starts_with('('))
                })
            })
            .flatten();
        if let Some(name) = name {
            found = Some((index, *name));
            index += name.len() + 1;
            continue;
        }

        index += 1;
    }

    found
}

/// Evaluates the functions of a value the engine can: `calc()`, `min()`, `max()` and `clamp()` over
/// px and numbers, `light-dark()` for the theme, and `color-mix(in srgb, ...)`; anything else is left
/// as written.
pub fn evaluate_value(value: &str, is_dark: bool) -> String {
    let mut text = value.to_owned();
    while let Some((start, name)) = last_call(&text) {
        let open = start + name.len();
        let close = close_paren_of(&text, open);
        let inner = text.get(open + 1..close).unwrap_or("").to_owned();
        let result =
            call_result(name, &inner, is_dark).unwrap_or_else(|| format!("{name}{HELD}({inner})"));
        let after = text.get(close + 1..).unwrap_or("");
        text = format!("{}{result}{after}", text.get(..start).unwrap_or(""));
    }

    text.replace(HELD, "")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn evaluates_math_and_theme_functions() {
        assert_eq!(evaluate_value("calc(10px + 2 * 3px)", false), "16px");
        assert_eq!(evaluate_value("min(10px, 4px) max(1, 2)", false), "4px 2");
        assert_eq!(evaluate_value("clamp(1px, 50px, 20px)", false), "20px");
        assert_eq!(evaluate_value("light-dark(white, black)", true), "black");
        assert_eq!(evaluate_value("calc(1em + 2px)", false), "calc(1em + 2px)");
        assert_eq!(
            evaluate_value("color-mix(in srgb, red, blue)", false),
            "#800080"
        );
        assert_eq!(
            evaluate_value("color-mix(in srgb, red 25%, transparent)", false),
            "#ff000040"
        );
    }
}
