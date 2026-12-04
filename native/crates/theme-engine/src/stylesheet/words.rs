//! The values of a theme's declarations: variables, quotes, numbers and the short forms.

use serde_json::Value;
use style_engine::javascript::{format_number, js_number, js_round, js_trim};

const WHOLE_PERCENT: f64 = 100.0;
const VARIABLE_OPEN: &str = "var(";
const CUSTOM_PREFIX: &str = "--";
const URL_OPEN: &str = "url(";

fn is_name_character(character: char) -> bool {
    character.is_ascii_alphanumeric() || matches!(character, '_' | '-')
}

// `var( --name )` at the start, past its `var(`: the name and what follows.
fn variable_at(inside: &str) -> Option<(&str, &str)> {
    let named = inside.trim_start().strip_prefix(CUSTOM_PREFIX)?;
    let length = named
        .find(|character: char| !is_name_character(character))
        .unwrap_or(named.len());
    let (name, rest) = named.split_at_checked(length)?;
    let after = rest.trim_start().strip_prefix(')')?;
    (!name.is_empty()).then_some((name, after))
}

// `var(--accent)` becomes `accent`, which the theme refers to by name.
fn without_variables(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    let mut rest = value;
    while let Some((before, inside)) = rest.split_once(VARIABLE_OPEN) {
        out.push_str(before);
        if let Some((name, following)) = variable_at(inside) {
            out.push_str(name);
            rest = following;
        } else {
            out.push_str(VARIABLE_OPEN);
            rest = inside;
        }
    }

    out.push_str(rest);
    out
}

fn is_line_end(character: char) -> bool {
    matches!(character, '\n' | '\r' | '\u{2028}' | '\u{2029}')
}

// The inside of a text wrapped in one pair of matching quotes.
fn unquoted(text: &str) -> Option<&str> {
    ['"', '\''].into_iter().find_map(|quote| {
        text.strip_prefix(quote)?
            .strip_suffix(quote)
            .filter(|inside| !inside.contains(is_line_end))
    })
}

/// A value with its variables named and its surrounding quotes taken off.
pub(crate) fn plain(value: &str) -> String {
    let named = without_variables(value);
    js_trim(unquoted(&named).unwrap_or(&named)).to_owned()
}

// `\d+`.
fn is_digits(text: &str) -> bool {
    !text.is_empty() && text.bytes().all(|byte| byte.is_ascii_digit())
}

// `-?\d+(\.\d+)?`.
fn is_number(text: &str) -> bool {
    let unsigned = text.strip_prefix('-').unwrap_or(text);
    match unsigned.split_once('.') {
        Some((whole, fraction)) => is_digits(whole) && is_digits(fraction),
        None => is_digits(unsigned),
    }
}

// A number as JSON holds it; what JSON cannot hold is `null`.
fn number_value(number: f64) -> Value {
    serde_json::from_str(&format_number(number)).unwrap_or(Value::Null)
}

/// The value of a component's property: a number, a boolean or the text.
pub(crate) fn ui_value(value: &str) -> Value {
    let text = plain(value);
    if is_number(&text) {
        return number_value(js_number(&text));
    }

    match text.as_str() {
        "true" => Value::Bool(true),
        "false" => Value::Bool(false),
        _ => Value::String(text),
    }
}

/// `opacity` as a whole percentage.
pub(crate) fn opacity_of(value: &str) -> Value {
    let percent = value.strip_suffix('%').filter(|digits| is_digits(digits));
    number_value(match percent {
        Some(digits) => js_number(digits),
        None => js_round(js_number(value) * WHOLE_PERCENT),
    })
}

/// The address of `url("...")`, quoted or not.
pub(crate) fn url_of(value: &str) -> Option<&str> {
    let inside = js_trim(value.strip_prefix(URL_OPEN)?.strip_suffix(')')?);
    let quoted = unquoted(inside).filter(|address| !address.is_empty());
    let address = quoted.unwrap_or(inside);
    let is_address = !address.is_empty() && !address.contains(is_line_end);
    is_address.then_some(address)
}
