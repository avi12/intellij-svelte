//! The words of a value: spaces outside parentheses, lengths in px and colors.

use crate::javascript::number::{
    byte_of, is_decimal, is_js_space, js_number, js_round, js_trim, parse_float,
};

const BYTE: f64 = 255.0;
const FULL_PERCENT: f64 = 100.0;
const HEX_RADIX: u32 = 16;
const ALPHA_PART: usize = 3;
const SHORT_HEX_DIGITS: usize = 4;

const NAMED_COLORS: [(&str, &str); 10] = [
    ("black", "#000000"),
    ("white", "#ffffff"),
    ("red", "#ff0000"),
    ("green", "#008000"),
    ("blue", "#0000ff"),
    ("yellow", "#ffff00"),
    ("orange", "#ffa500"),
    ("gray", "#808080"),
    ("grey", "#808080"),
    ("transparent", "#00000000"),
];

/// Splits a value at the spaces outside parentheses and quotes: `1fr repeat(2, 10px)` is two parts.
pub fn split_value(value: &str) -> Vec<String> {
    let mut parts = Vec::new();
    let mut depth = 0_i32;
    let mut quote: Option<char> = None;
    let mut current = String::new();
    for character in js_trim(value).chars() {
        let is_quote = character == '"' || character == '\'';
        if is_quote {
            quote = match quote {
                Some(open) if open == character => None,
                Some(open) => Some(open),
                None => Some(character),
            };
        }

        let is_outside = quote.is_none();
        let is_opening = is_outside && character == '(';
        if is_opening {
            depth += 1;
        }

        let is_closing = is_outside && character == ')';
        if is_closing {
            depth -= 1;
        }

        let is_separator = is_outside && depth == 0 && is_js_space(character);
        if !is_separator {
            current.push(character);
            continue;
        }

        if !current.is_empty() {
            parts.push(std::mem::take(&mut current));
        }
    }

    if !current.is_empty() {
        parts.push(current);
    }

    parts
}

/// Reads a length: `0` or a number of `px`, the one unit the IDE's scale can take.
pub fn parse_length(text: &str) -> Option<f64> {
    let is_zero = text == "0";
    if is_zero {
        return Some(0.0);
    }

    let amount = text.strip_suffix("px")?;
    is_decimal(amount, true).then(|| js_number(amount))
}

fn clamp_byte(number: f64) -> f64 {
    js_round(number).clamp(0.0, BYTE)
}

fn channel_of(text: &str) -> Option<f64> {
    let number = parse_float(text);
    if number.is_nan() {
        return None;
    }

    Some(clamp_byte(if text.ends_with('%') {
        number * BYTE / FULL_PERCENT
    } else {
        number
    }))
}

fn alpha_of(text: Option<&str>) -> Option<f64> {
    let Some(text) = text else {
        return Some(BYTE);
    };
    let number = parse_float(text);
    if number.is_nan() {
        return None;
    }

    Some(clamp_byte(if text.ends_with('%') {
        number * BYTE / FULL_PERCENT
    } else {
        number * BYTE
    }))
}

/// Two lower-case hex digits of a byte.
pub(crate) fn hex_of(byte: f64) -> String {
    format!("{:02x}", byte_of(byte))
}

fn parse_function_color(body: &str) -> Option<String> {
    let parts: Vec<&str> = body
        .split(|character: char| is_js_space(character) || character == ',' || character == '/')
        .filter(|part| !part.is_empty())
        .collect();
    let red = channel_of(parts.first()?)?;
    let green = channel_of(parts.get(1)?)?;
    let blue = channel_of(parts.get(2)?)?;
    let alpha = alpha_of(parts.get(ALPHA_PART).copied())?;
    let is_opaque = (alpha - BYTE).abs() < f64::EPSILON;
    let suffix = if is_opaque {
        String::new()
    } else {
        hex_of(alpha)
    };
    Some(format!(
        "#{}{}{}{suffix}",
        hex_of(red),
        hex_of(green),
        hex_of(blue)
    ))
}

fn is_hex_color(digits: &str) -> bool {
    matches!(digits.len(), 3 | 4 | 6 | 8) && digits.bytes().all(|byte| byte.is_ascii_hexdigit())
}

/// Reads a color: `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()`, `rgba()` or a few names.
pub fn parse_color(text: &str) -> Option<String> {
    let value = js_trim(text).to_lowercase();
    if let Some((_, hex)) = NAMED_COLORS.iter().find(|(name, _)| *name == value) {
        return Some((*hex).to_owned());
    }

    if let Some(digits) = value.strip_prefix('#') {
        if !is_hex_color(digits) {
            return None;
        }

        let is_short = digits.len() <= SHORT_HEX_DIGITS;
        if is_short {
            return Some(format!(
                "#{}",
                digits
                    .chars()
                    .flat_map(|digit| [digit, digit])
                    .collect::<String>()
            ));
        }

        return Some(value);
    }

    let body = value
        .strip_prefix("rgba(")
        .or_else(|| value.strip_prefix("rgb("))?
        .strip_suffix(')')?;
    let is_unreadable = body.is_empty() || body.contains('\n');
    if is_unreadable {
        return None;
    }

    parse_function_color(body)
}

/// The four channels of a color, the alpha 255 when it is opaque.
pub(crate) fn channels_of(text: &str) -> Option<[f64; 4]> {
    let color = parse_color(text)?;
    let digits = color.get(1..)?;
    let mut bytes = [BYTE; 4];
    for (i_channel, byte) in bytes.iter_mut().enumerate() {
        let offset = i_channel * 2;
        if let Some(pair) = digits.get(offset..offset + 2) {
            *byte = u8::from_str_radix(pair, HEX_RADIX).map_or(f64::NAN, f64::from);
        }
    }

    Some(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_colors_and_lengths() {
        assert_eq!(parse_color("#ABC").as_deref(), Some("#aabbcc"));
        assert_eq!(
            parse_color("rgba(255, 0, 0, 0.5)").as_deref(),
            Some("#ff000080")
        );
        assert_eq!(parse_color("rgb(10% 0 0)").as_deref(), Some("#1a0000"));
        assert_eq!(parse_color("teal"), None);
        assert_eq!(parse_length("12px"), Some(12.0));
        assert_eq!(parse_length("-1.5px"), Some(-1.5));
        assert_eq!(parse_length("12"), None);
        assert_eq!(
            split_value(" 1fr  repeat(2, 10px) 'a b' "),
            ["1fr", "repeat(2, 10px)", "'a b'"]
        );
    }
}
