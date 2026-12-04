//! JavaScript's number semantics, where the engine must agree with the TypeScript one to the digit:
//! `Number()`, `parseFloat()`, `Math.round()` and `String(number)`.

const HEX_RADIX: u32 = 16;
const OCTAL_RADIX: u32 = 8;
const HALF: f64 = 0.5;
const BYTE_MAX: f64 = 255.0;

/// Whether a character is JavaScript whitespace for `trim()` and `\s`.
pub(crate) fn is_js_space(character: char) -> bool {
    character.is_whitespace() || character == '\u{feff}'
}

/// `String.prototype.trim()`.
pub(crate) fn js_trim(text: &str) -> &str {
    text.trim_matches(is_js_space)
}

/// Whether `text` is the whole of `\d*\.?\d+`, with a leading `-` when `is_signed`.
pub(crate) fn is_decimal(text: &str, is_signed: bool) -> bool {
    let unsigned = if is_signed {
        text.strip_prefix('-').unwrap_or(text)
    } else {
        text
    };
    let (whole, fraction) = match unsigned.split_once('.') {
        Some((whole, fraction)) => (whole, Some(fraction)),
        None => (unsigned, None),
    };
    let is_digits = |part: &str| part.bytes().all(|byte| byte.is_ascii_digit());
    match fraction {
        Some(fraction) => is_digits(whole) && !fraction.is_empty() && is_digits(fraction),
        None => !whole.is_empty() && is_digits(whole),
    }
}

fn is_literal(text: &str) -> bool {
    let unsigned = text.strip_prefix(['+', '-']).unwrap_or(text);
    let (mantissa, exponent) = match unsigned.find(['e', 'E']) {
        Some(index) => (
            unsigned.get(..index).unwrap_or(""),
            unsigned.get(index + 1..),
        ),
        None => (unsigned, None),
    };
    let (whole, fraction) = mantissa.split_once('.').unwrap_or((mantissa, ""));
    let is_digits = |part: &str| part.bytes().all(|byte| byte.is_ascii_digit());
    let has_mantissa =
        is_digits(whole) && is_digits(fraction) && !(whole.is_empty() && fraction.is_empty());
    let has_exponent = exponent.is_none_or(|exponent| {
        let digits = exponent.strip_prefix(['+', '-']).unwrap_or(exponent);
        !digits.is_empty() && is_digits(digits)
    });
    has_mantissa && has_exponent
}

fn radix_number(text: &str) -> Option<f64> {
    let lower = text.get(..2)?.to_ascii_lowercase();
    let radix = match lower.as_str() {
        "0x" => HEX_RADIX,
        "0o" => OCTAL_RADIX,
        "0b" => 2,
        _ => return None,
    };
    let digits = text.get(2..)?;
    if digits.is_empty() {
        return Some(f64::NAN);
    }

    let mut value = 0.0;
    for character in digits.chars() {
        let Some(digit) = character.to_digit(radix) else {
            return Some(f64::NAN);
        };
        value = value * f64::from(radix) + f64::from(digit);
    }

    Some(value)
}

/// `Number(text)`: the whole text as a number, `NaN` when it is not one, `0` when it is blank.
pub(crate) fn js_number(text: &str) -> f64 {
    let trimmed = js_trim(text);
    if trimmed.is_empty() {
        return 0.0;
    }

    if let Some(value) = radix_number(trimmed) {
        return value;
    }

    match trimmed {
        "Infinity" | "+Infinity" => return f64::INFINITY,
        "-Infinity" => return f64::NEG_INFINITY,
        _ => {}
    }

    if !is_literal(trimmed) {
        return f64::NAN;
    }

    trimmed.parse().unwrap_or(f64::NAN)
}

/// `parseFloat(text)`: the longest number at the start of the text, `NaN` when there is none.
pub(crate) fn parse_float(text: &str) -> f64 {
    let trimmed = text.trim_start_matches(is_js_space);
    let bytes = trimmed.as_bytes();
    let mut end = 0;
    let mut best = None;
    if matches!(bytes.first(), Some(b'+' | b'-')) {
        end = 1;
    }

    let sign_end = end;
    if trimmed
        .get(sign_end..)
        .is_some_and(|rest| rest.starts_with("Infinity"))
    {
        return if trimmed.starts_with('-') {
            f64::NEG_INFINITY
        } else {
            f64::INFINITY
        };
    }

    while bytes.get(end).is_some_and(u8::is_ascii_digit) {
        end += 1;
        best = Some(end);
    }

    let has_point = bytes.get(end) == Some(&b'.');
    if has_point {
        end += 1;
        while bytes.get(end).is_some_and(u8::is_ascii_digit) {
            end += 1;
            best = Some(end);
        }
    }

    let Some(mantissa_end) = best else {
        return f64::NAN;
    };
    let mut whole_end = mantissa_end;
    if matches!(bytes.get(mantissa_end), Some(b'e' | b'E')) {
        let mut cursor = mantissa_end + 1;
        if matches!(bytes.get(cursor), Some(b'+' | b'-')) {
            cursor += 1;
        }

        let digits_start = cursor;
        while bytes.get(cursor).is_some_and(u8::is_ascii_digit) {
            cursor += 1;
        }

        let has_digits = cursor > digits_start;
        if has_digits {
            whole_end = cursor;
        }
    }

    trimmed
        .get(..whole_end)
        .and_then(|number| number.parse().ok())
        .unwrap_or(f64::NAN)
}

/// `Math.round(value)`: to the nearest integer, a half up.
pub(crate) fn js_round(value: f64) -> f64 {
    if !value.is_finite() {
        return value;
    }

    let floor = value.floor();
    let is_upper_half = value - floor >= HALF;
    if is_upper_half {
        floor + 1.0
    } else {
        floor
    }
}

/// `Math.min`/`Math.max` over numbers: `NaN` when any is.
pub(crate) fn js_extreme(values: &[f64], is_max: bool) -> f64 {
    let mut result = if is_max {
        f64::NEG_INFINITY
    } else {
        f64::INFINITY
    };
    for &value in values {
        if value.is_nan() {
            return f64::NAN;
        }

        let is_better = if is_max {
            value > result
        } else {
            value < result
        };
        if is_better {
            result = value;
        }
    }

    result
}

const MAX_PLAIN_EXPONENT: i32 = 21;
const MIN_PLAIN_EXPONENT: i32 = -6;

/// `String(value)`: the shortest digits that read back as the number, written as JavaScript does.
pub(crate) fn format_number(value: f64) -> String {
    if value.is_nan() {
        return "NaN".to_owned();
    }

    let is_zero = value == 0.0;
    if is_zero {
        return "0".to_owned();
    }

    if value.is_infinite() {
        let is_positive = value > 0.0;
        return if is_positive { "Infinity" } else { "-Infinity" }.to_owned();
    }

    let is_negative = value < 0.0;
    if is_negative {
        return format!("-{}", format_number(-value));
    }

    let scientific = format!("{value:e}");
    let (mantissa, exponent) = scientific.split_once('e').unwrap_or((&scientific, "0"));
    let digits: String = mantissa.chars().filter(char::is_ascii_digit).collect();
    let exponent: i32 = exponent.parse().unwrap_or(0);
    let count = i32::try_from(digits.len()).unwrap_or(i32::MAX);
    let point = exponent + 1;
    let is_integer_form = count <= point && point <= MAX_PLAIN_EXPONENT;
    if is_integer_form {
        let zeros = usize::try_from(point - count).unwrap_or(0);
        return format!("{digits}{}", "0".repeat(zeros));
    }

    let is_decimal_form = 0 < point && point <= MAX_PLAIN_EXPONENT;
    if is_decimal_form {
        let split = usize::try_from(point).unwrap_or(0);
        let (whole, fraction) = digits.split_at(split.min(digits.len()));
        return format!("{whole}.{fraction}");
    }

    let is_small_form = MIN_PLAIN_EXPONENT < point && point <= 0;
    if is_small_form {
        let zeros = usize::try_from(-point).unwrap_or(0);
        return format!("0.{}{digits}", "0".repeat(zeros));
    }

    let is_negative_exponent = point - 1 < 0;
    let sign = if is_negative_exponent { '-' } else { '+' };
    let magnitude = (point - 1).abs();
    let (first, rest) = digits.split_at(1.min(digits.len()));
    if rest.is_empty() {
        format!("{first}e{sign}{magnitude}")
    } else {
        format!("{first}.{rest}e{sign}{magnitude}")
    }
}

/// A byte from a number already rounded and clamped to 0..=255.
#[expect(
    clippy::as_conversions,
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    reason = "the callers clamp and round first, so the value is a whole number from 0 to 255"
)]
pub(crate) fn byte_of(value: f64) -> u8 {
    value.clamp(0.0, BYTE_MAX) as u8
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_numbers_as_javascript() {
        assert_eq!(format_number(1.0), "1");
        assert_eq!(format_number(1.5), "1.5");
        assert_eq!(format_number(0.1), "0.1");
        assert_eq!(format_number(1e21), "1e+21");
        assert_eq!(format_number(1e-7), "1e-7");
        assert_eq!(format_number(123_456.0), "123456");
        assert_eq!(format_number(-0.25), "-0.25");
        assert_eq!(format_number(0.000_001), "0.000001");
    }

    #[test]
    fn reads_numbers_as_javascript() {
        assert_eq!(js_number(""), 0.0);
        assert_eq!(js_number(" 12 "), 12.0);
        assert_eq!(js_number(".5"), 0.5);
        assert_eq!(js_number("5."), 5.0);
        assert_eq!(js_number("0x10"), 16.0);
        assert!(js_number("1px").is_nan());
        assert!(js_number("inf").is_nan());
        assert_eq!(parse_float("12.5%"), 12.5);
        assert_eq!(parse_float("1e3px"), 1000.0);
        assert!(parse_float("px").is_nan());
        assert_eq!(js_round(2.5), 3.0);
        assert_eq!(js_round(-2.5), -2.0);
    }

    #[test]
    fn reads_decimals() {
        assert!(is_decimal("5", false));
        assert!(is_decimal(".5", false));
        assert!(is_decimal("-1.5", true));
        assert!(!is_decimal("5.", false));
        assert!(!is_decimal("-1", false));
        assert!(!is_decimal("", false));
    }
}
