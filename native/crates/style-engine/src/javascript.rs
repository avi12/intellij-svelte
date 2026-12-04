//! What the engine borrows from JavaScript to answer exactly as the TypeScript engine does.

pub(crate) mod number;
pub mod object;

use serde_json::Value;

pub use number::{format_number, js_number, js_round, js_trim};

/// `String(value)` of an attribute's JSON value; `None` for `null`.
pub(crate) fn js_string(value: &Value) -> Option<String> {
    match value {
        Value::Null => None,
        other => Some(stringify(other)),
    }
}

fn stringify(value: &Value) -> String {
    match value {
        Value::Null => String::new(),
        Value::Bool(flag) => flag.to_string(),
        Value::Number(number) => number.as_f64().map_or_default(format_number),
        Value::String(text) => text.clone(),
        Value::Array(items) => items.iter().map(stringify).collect::<Vec<_>>().join(","),
        Value::Object(_) => "[object Object]".to_owned(),
    }
}

/// Splits at runs of `separator` as `text.split(/x+/)` does: no empty piece between two of them.
pub(crate) fn split_runs(text: &str, separator: char) -> Vec<&str> {
    let mut pieces = Vec::new();
    let mut start = 0;
    let mut chars = text.char_indices().peekable();
    while let Some((index, character)) = chars.next() {
        let is_other = character != separator;
        if is_other {
            continue;
        }

        pieces.push(text.get(start..index).unwrap_or(""));
        let mut end = index + character.len_utf8();
        while let Some(&(next, following)) = chars.peek() {
            let is_run_over = following != separator;
            if is_run_over {
                break;
            }

            end = next + following.len_utf8();
            chars.next();
        }

        start = end;
    }

    pieces.push(text.get(start..).unwrap_or(""));
    pieces
}
