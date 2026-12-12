//! `var()`: a custom property's value written where it is asked for.

use std::collections::HashMap;

use crate::javascript::number::{is_js_space, js_trim};
use crate::stylesheet::Registered;
use crate::values::evaluate_value;
use crate::values::units::{resolve_units, Units};

const VAR_START: &str = "var(";
const MAX_VAR_DEPTH: usize = 8;
const NAME_PREFIX: &str = "--";

struct VarCall<'a> {
    length: usize,
    name: &'a str,
    fallback: Option<&'a str>,
}

// The fallback: text holding at most one level of parentheses at a time, then the closing one.
fn fallback_end(text: &str) -> Option<usize> {
    let mut depth = 0_i32;
    for (i_byte, byte) in text.bytes().enumerate() {
        let is_end = byte == b')' && depth == 0;
        if is_end {
            return Some(i_byte);
        }

        match byte {
            b'(' => depth += 1,
            b')' => depth -= 1,
            _ => {}
        }
    }

    None
}

// `/var\(\s*(--[\w-]+)\s*(?:,\s*(fallback))?\)/` at the start of the text.
fn read_call(text: &str) -> Option<VarCall<'_>> {
    let inside = text
        .strip_prefix(VAR_START)?
        .trim_start_matches(is_js_space);
    let after_prefix = inside.strip_prefix(NAME_PREFIX)?;
    let name_length = after_prefix
        .find(|found: char| !(found.is_ascii_alphanumeric() || found == '_' || found == '-'))
        .unwrap_or(after_prefix.len());
    let is_unnamed = name_length == 0;
    if is_unnamed {
        return None;
    }

    let name = inside.get(..NAME_PREFIX.len() + name_length)?;
    let rest = inside.get(name.len()..)?.trim_start_matches(is_js_space);
    let (fallback, tail) = match rest.strip_prefix(',') {
        None => (None, rest),
        Some(written) => {
            let value = written.trim_start_matches(is_js_space);
            let end = fallback_end(value)?;
            (value.get(..end), value.get(end..)?)
        }
    };
    let after = tail.strip_prefix(')')?;
    Some(VarCall {
        length: text.len() - after.len(),
        name,
        fallback,
    })
}

// One pass over the text: every call replaced, `None` when one has nothing to write.
fn replace_calls(text: &str, custom: &HashMap<String, String>) -> Option<String> {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(start) = rest.find(VAR_START) {
        out.push_str(rest.get(..start)?);
        let tail = rest.get(start..)?;
        let Some(call) = read_call(tail) else {
            out.push_str(VAR_START);
            rest = tail.get(VAR_START.len()..)?;
            continue;
        };

        let found = custom
            .get(call.name)
            .map(String::as_str)
            .or_else(|| call.fallback.map(js_trim))?;
        out.push_str(found);
        rest = tail.get(call.length..)?;
    }

    out.push_str(rest);
    Some(out)
}

/// The custom properties an element starts with: its parent's, but for one `@property` says does
/// not inherit, and the initial value of each registered one that has none.
pub(crate) fn inherited(
    parent: Option<&HashMap<String, String>>,
    registered: &HashMap<String, Registered>,
) -> HashMap<String, String> {
    let mut custom = parent.cloned().unwrap_or_default();
    for (name, property) in registered {
        if !property.is_inherited {
            custom.remove(name);
        }

        if let Some(initial) = &property.initial {
            custom
                .entry(name.clone())
                .or_insert_with(|| initial.clone());
        }
    }

    custom
}

/// The value with its variables written in and its functions worked out, `None` when a custom
/// property it asks for is not set.
pub(crate) fn resolve_value(
    value: &str,
    custom: &HashMap<String, String>,
    is_dark: bool,
    units: &Units,
) -> Option<String> {
    let mut current = value.to_owned();
    for _ in 0..MAX_VAR_DEPTH {
        if !current.contains(VAR_START) {
            break;
        }

        current = replace_calls(&current, custom)?;
    }

    let is_unresolved = current.contains(VAR_START);
    (!is_unresolved).then(|| evaluate_value(&resolve_units(&current, units), is_dark))
}
