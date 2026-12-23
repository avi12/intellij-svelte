//! The words of a value: spaces outside parentheses, lengths in px and colors.

use crate::javascript::number::{is_js_space, js_trim};
use crate::values::color::color_of;
use crate::values::read::length;

const BYTE: f64 = 255.0;
const HEX_RADIX: u32 = 16;

/// Splits a value at the spaces outside parentheses, brackets and quotes: `[a b] repeat(2, 10px)` is
/// two parts.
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
        let is_opening = is_outside && matches!(character, '(' | '[');
        if is_opening {
            depth += 1;
        }

        let is_closing = is_outside && matches!(character, ')' | ']');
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

/// Reads a length in px: `0`, or a number of a unit that does not depend on the element.
pub fn parse_length(text: &str) -> Option<f64> {
    length(text)
}

/// Reads a color: hex, a name, or a color function, as `#rrggbb` or `#rrggbbaa`.
pub fn parse_color(text: &str) -> Option<String> {
    color_of(text).map(|color| color.hex())
}

/// The four channels of a color, the alpha 255 when it is opaque.
pub fn channels_of(text: &str) -> Option<[f64; 4]> {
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
        assert_eq!(parse_color("teal").as_deref(), Some("#008080"));
        assert_eq!(parse_color("hsl(120 100% 25%)").as_deref(), Some("#008000"));
        assert_eq!(
            parse_color("oklch(62.8% 0.2577 29.23)").as_deref(),
            Some("#ff0000")
        );
        assert_eq!(
            parse_color("lab(100 0 0 / 50%)").as_deref(),
            Some("#ffffff80")
        );
        assert_eq!(parse_color("hwb(0 0% 0%)").as_deref(), Some("#ff0000"));
        assert_eq!(parse_color("nope"), None);
        assert_eq!(parse_length("12px"), Some(12.0));
        assert_eq!(parse_length("-1.5px"), Some(-1.5));
        assert_eq!(parse_length("12"), None);
        assert_eq!(
            split_value(" 1fr  repeat(2, 10px) 'a b' "),
            ["1fr", "repeat(2, 10px)", "'a b'"]
        );
    }
}
