//! How JavaScript turns values into text (`String(value)`, `${number}`,
//! `JSON.stringify`), so messages and literals read exactly as the TypeScript
//! build wrote them.

use std::fmt::Write as _;

use serde_json::Value;

/// The largest decimal exponent JavaScript still writes without `e`.
const MAX_PLAIN_EXPONENT: i32 = 21;
/// The smallest decimal exponent JavaScript still writes without `e`.
const MIN_PLAIN_EXPONENT: i32 = -6;

/// A number as JavaScript's `String(number)` writes it.
pub(crate) fn number(value: f64) -> String {
    let mut out = String::new();
    write_number(&mut out, value);
    out
}

/// Appends a number as JavaScript's `String(number)` writes it.
pub(crate) fn write_number(out: &mut String, value: f64) {
    if value.is_nan() {
        out.push_str("NaN");
        return;
    }
    if value.is_infinite() {
        let is_positive = value > 0.0;
        out.push_str(if is_positive { "Infinity" } else { "-Infinity" });
        return;
    }
    let is_zero = value == 0.0;
    if is_zero {
        out.push('0');
        return;
    }
    // Rust's shortest round-trip digits, read back into JavaScript's layout.
    let scientific = format!("{:e}", value.abs());
    let Some((mantissa, exponent)) = scientific.split_once('e') else {
        out.push_str(&scientific);
        return;
    };
    let digits: String = mantissa.chars().filter(char::is_ascii_digit).collect();
    let Ok(exponent) = exponent.parse::<i32>() else {
        out.push_str(&scientific);
        return;
    };
    let is_negative = value < 0.0;
    if is_negative {
        out.push('-');
    }
    layout(out, &digits, exponent + 1);
}

/// JavaScript's `Number::toString` for the digits `digits` times ten to `point - digits.len()`.
fn layout(out: &mut String, digits: &str, point: i32) {
    let count = i32::try_from(digits.len()).unwrap_or(i32::MAX);
    let is_whole = count <= point && point <= MAX_PLAIN_EXPONENT;
    if is_whole {
        out.push_str(digits);
        (count..point).for_each(|_| out.push('0'));
        return;
    }
    let is_split = 0 < point && point <= MAX_PLAIN_EXPONENT;
    if is_split {
        let split = usize::try_from(point).unwrap_or(0);
        let (whole, fraction) = digits.split_at(split.min(digits.len()));
        out.push_str(whole);
        out.push('.');
        out.push_str(fraction);
        return;
    }
    let is_small = MIN_PLAIN_EXPONENT < point && point <= 0;
    if is_small {
        out.push_str("0.");
        (point..0).for_each(|_| out.push('0'));
        out.push_str(digits);
        return;
    }
    let mut characters = digits.chars();
    if let Some(first) = characters.next() {
        out.push(first);
    }
    let rest = characters.as_str();
    if !rest.is_empty() {
        out.push('.');
        out.push_str(rest);
    }
    let exponent = point - 1;
    let is_negative_exponent = exponent < 0;
    let sign = if is_negative_exponent { '-' } else { '+' };
    let _ = write!(out, "e{sign}{}", exponent.abs());
}

/// A JSON value as JavaScript's `String(value)` writes it.
pub(crate) fn string(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        Value::Array(items) => items
            .iter()
            .map(|item| {
                if item.is_null() {
                    String::new()
                } else {
                    string(item)
                }
            })
            .collect::<Vec<_>>()
            .join(","),
        Value::Object(_) => "[object Object]".to_owned(),
        Value::Null => "null".to_owned(),
        Value::Bool(flag) => flag.to_string(),
        Value::Number(_) => number(value.as_f64().unwrap_or(f64::NAN)),
    }
}

/// A string as `JSON.stringify` quotes it.
pub(crate) fn quoted(text: &str) -> String {
    serde_json::to_string(text).unwrap_or_default()
}

/// A JSON value as `JSON.stringify` writes it.
pub(crate) fn stringify(value: &Value) -> String {
    match value {
        Value::Null => "null".to_owned(),
        Value::Bool(flag) => flag.to_string(),
        Value::Number(_) => {
            let float = value.as_f64().unwrap_or(f64::NAN);
            if float.is_finite() {
                number(float)
            } else {
                "null".to_owned()
            }
        }
        Value::String(text) => quoted(text),
        Value::Array(items) => {
            let inner: Vec<String> = items.iter().map(stringify).collect();
            format!("[{}]", inner.join(","))
        }
        Value::Object(entries) => {
            let inner: Vec<String> = entries
                .iter()
                .map(|(key, item)| format!("{}:{}", quoted(key), stringify(item)))
                .collect();
            format!("{{{}}}", inner.join(","))
        }
    }
}

#[cfg(test)]
mod tests {
    use crate::extensions::text::javascript::number;

    const CASES: [(f64, &str); 8] = [
        (1.0, "1"),
        (-2.5, "-2.5"),
        (0.1, "0.1"),
        (1e21, "1e+21"),
        (1.5e-7, "1.5e-7"),
        (0.000_001, "0.000001"),
        (123_456_789_012.0, "123456789012"),
        (-0.0, "0"),
    ];

    #[test]
    fn numbers_read_as_javascript_writes_them() {
        for (value, text) in CASES {
            assert_eq!(number(value), text, "{value}");
        }
    }
}
