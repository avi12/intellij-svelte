//! `calc()`, `min()`, `max()`, `clamp()`, `light-dark()` and `color-mix()`: the functions of a value
//! the engine works out before a property reads it.

use crate::javascript::number::{
    format_number, is_decimal, is_js_space, js_extreme, js_number, js_round, js_trim, parse_float,
};
use crate::values::value::{channels_of, hex_of};

const CALLS: [&str; 6] = ["calc", "min", "max", "clamp", "light-dark", "color-mix"];
const HELD: char = '\u{1}';
const PRECISION: f64 = 1000.0;
const HALF: f64 = 50.0;
const FULL_PERCENT: f64 = 100.0;
const BYTE: f64 = 255.0;
const CLAMP_ARGUMENTS: usize = 3;
const COLOR_CHANNELS: usize = 3;
const PIXEL_UNIT: &str = "px";

struct Quantity {
    amount: f64,
    unit: String,
}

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

struct ExpressionReader<'text> {
    bytes: &'text [u8],
    text: &'text str,
    cursor: usize,
}

impl ExpressionReader<'_> {
    fn read(mut self) -> Option<Quantity> {
        let result = self.sum()?;
        self.skip();
        (self.cursor >= self.bytes.len()).then_some(result)
    }

    fn skip(&mut self) {
        let spaces = self.bytes.get(self.cursor..).map_or(0, |rest| {
            rest.iter().take_while(|byte| **byte == b' ').count()
        });
        self.cursor += spaces;
    }

    fn peek(&mut self) -> Option<u8> {
        self.skip();
        self.bytes.get(self.cursor).copied()
    }

    fn digits(&self, from: usize) -> usize {
        let mut end = from;
        while self.bytes.get(end).is_some_and(u8::is_ascii_digit) {
            end += 1;
        }

        end
    }

    // `-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?` then `[a-z%]*`: where the number ends and where the unit does.
    fn number_token(&self) -> Option<(usize, usize)> {
        let mut end = self.cursor;
        let is_signed = self.bytes.get(end) == Some(&b'-');
        if is_signed {
            end += 1;
        }

        let whole_end = self.digits(end);
        let has_whole = whole_end > end;
        if has_whole {
            end = whole_end;
            let has_point = self.bytes.get(end) == Some(&b'.');
            if has_point {
                end = self.digits(end + 1);
            }
        } else {
            let fraction_end = self.digits(end + 1);
            let is_fraction = self.bytes.get(end) == Some(&b'.') && fraction_end > end + 1;
            if !is_fraction {
                return None;
            }

            end = fraction_end;
        }

        if matches!(self.bytes.get(end), Some(b'e' | b'E')) {
            let mut exponent = end + 1;
            if matches!(self.bytes.get(exponent), Some(b'+' | b'-')) {
                exponent += 1;
            }

            let exponent_end = self.digits(exponent);
            let has_exponent = exponent_end > exponent;
            if has_exponent {
                end = exponent_end;
            }
        }

        let mut unit_end = end;
        while self
            .bytes
            .get(unit_end)
            .is_some_and(|byte| byte.is_ascii_alphabetic() || *byte == b'%')
        {
            unit_end += 1;
        }

        Some((end, unit_end))
    }

    fn factor(&mut self) -> Option<Quantity> {
        let is_call = self.peek() == Some(b'(');
        if is_call {
            self.cursor += 1;
            let inner = self.sum()?;
            self.skip();
            self.cursor += 1;
            return Some(inner);
        }

        let (number_end, unit_end) = self.number_token()?;
        let number = self.text.get(self.cursor..number_end)?;
        let unit = self.text.get(number_end..unit_end)?.to_ascii_lowercase();
        self.cursor = unit_end;
        let is_known = unit.is_empty() || unit == PIXEL_UNIT;
        is_known.then(|| Quantity {
            amount: parse_float(number),
            unit,
        })
    }

    fn product(&mut self) -> Option<Quantity> {
        let mut left = self.factor()?;
        while let Some(operator @ (b'*' | b'/')) = self.peek() {
            self.cursor += 1;
            let right = self.factor()?;
            let is_division = operator == b'/';
            let is_valid = if is_division {
                right.unit.is_empty()
            } else {
                left.unit.is_empty() || right.unit.is_empty()
            };
            if !is_valid {
                return None;
            }

            let amount = if is_division {
                left.amount / right.amount
            } else {
                left.amount * right.amount
            };
            let unit = if left.unit.is_empty() {
                right.unit
            } else {
                left.unit
            };
            left = Quantity { amount, unit };
        }

        Some(left)
    }

    fn sum(&mut self) -> Option<Quantity> {
        let mut left = self.product()?;
        while let Some(operator @ (b'+' | b'-')) = self.peek() {
            self.cursor += 1;
            let right = self.product()?;
            let is_mixed = right.unit != left.unit;
            if is_mixed {
                return None;
            }

            let is_minus = operator == b'-';
            left.amount += if is_minus {
                -right.amount
            } else {
                right.amount
            };
        }

        Some(left)
    }
}

fn quantity_of(expression: &str) -> Option<Quantity> {
    ExpressionReader {
        bytes: expression.as_bytes(),
        text: expression,
        cursor: 0,
    }
    .read()
}

fn format_quantity(quantity: &Quantity) -> String {
    format!(
        "{}{}",
        format_number(js_round(quantity.amount * PRECISION) / PRECISION),
        quantity.unit
    )
}

// `red 30%`: the color and its share; the share is the number after the last space.
fn mix_operand(part: &str) -> Option<([f64; 4], Option<f64>)> {
    let share = part.strip_suffix('%').and_then(|body| {
        let space = body.rfind(is_js_space)?;
        let number = body.get(space + 1..)?;
        if !is_decimal(number, true) {
            return None;
        }

        let color_end = body.get(..=space)?.trim_end_matches(is_js_space).len();
        Some((color_end, js_number(number)))
    });
    match share {
        Some((color_end, amount)) => Some((channels_of(part.get(..color_end)?)?, Some(amount))),
        None => Some((channels_of(part)?, None)),
    }
}

fn is_srgb_space(space: &str) -> bool {
    let lower = space.to_ascii_lowercase();
    lower.strip_prefix("in").is_some_and(|rest| {
        let words = rest.trim_start_matches(is_js_space);
        words.len() < rest.len() && words == "srgb"
    })
}

fn color_mix(parts: &[&str]) -> Option<String> {
    let [space, first, second] = parts else {
        return None;
    };
    if !is_srgb_space(space) {
        return None;
    }

    let (first, first_share) = mix_operand(first)?;
    let (second, second_share) = mix_operand(second)?;
    let known =
        first_share.unwrap_or_else(|| second_share.map_or(HALF, |share| FULL_PERCENT - share));
    let other = second_share.unwrap_or(FULL_PERCENT - known);
    let total = known + other;
    let (first_weight, second_weight) = (known / total, other / total);
    let [_, _, _, alpha_a] = first;
    let [_, _, _, alpha_b] = second;
    let alpha = alpha_a * first_weight + alpha_b * second_weight;
    let mut out = String::from("#");
    for (left, right) in first.iter().zip(second.iter()).take(COLOR_CHANNELS) {
        let premultiplied = left * alpha_a * first_weight + right * alpha_b * second_weight;
        let is_transparent = alpha == 0.0;
        let channel = if is_transparent {
            0.0
        } else {
            js_round(premultiplied / alpha).clamp(0.0, BYTE)
        };
        out.push_str(&hex_of(channel));
    }

    let is_translucent = js_round(alpha) != BYTE;
    if is_translucent {
        out.push_str(&hex_of(js_round(alpha).clamp(0.0, BYTE)));
    }

    Some(out)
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
