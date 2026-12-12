//! Reading a selector's text: lists split at their top-level commas, whitespace collapsed around
//! the combinators, and the `:global` wrappers taken off.

use crate::javascript::number::{is_js_space, js_trim};

const GLOBAL: &str = ":global";
const GLOBAL_CALL: &str = ":global(";

/// Splits at the commas outside parentheses, trimmed, without the empty parts.
pub fn split_list(text: &str) -> Vec<&str> {
    let mut parts = Vec::new();
    let mut depth = 0_i32;
    let mut start = 0;
    for (i_byte, byte) in text.bytes().enumerate() {
        match byte {
            b'(' => depth += 1,
            b')' => depth -= 1,
            b',' if depth == 0 => {
                parts.push(js_trim(text.get(start..i_byte).unwrap_or("")));
                start = i_byte + 1;
            }
            _ => {}
        }
    }

    parts.push(js_trim(text.get(start..).unwrap_or("")));
    parts.retain(|part| !part.is_empty());
    parts
}

/// Collapses whitespace to one space and drops it beside a `>`, `+` or `~` combinator (not inside `[...]`).
pub(crate) fn collapse(text: &str) -> String {
    let mut spaced = String::with_capacity(text.len());
    let mut is_in_space = false;
    for character in text.chars() {
        if is_js_space(character) {
            if !is_in_space {
                spaced.push(' ');
            }

            is_in_space = true;
            continue;
        }

        is_in_space = false;
        spaced.push(character);
    }

    let bytes = spaced.as_bytes();
    let is_combinator = |index: usize| {
        bytes.get(index).is_some_and(|byte| {
            let is_named = matches!(byte, b'>' | b'+' | b'~');
            // `[a~=b]` is an attribute test, not a combinator.
            is_named && bytes.get(index + 1) != Some(&b'=')
        })
    };
    let mut out = String::with_capacity(spaced.len());
    let mut brackets = 0_i32;
    for (i_char, character) in spaced.char_indices() {
        match character {
            '[' => brackets += 1,
            ']' => brackets -= 1,
            _ => {}
        }

        let is_beside_combinator = character == ' '
            && brackets == 0
            && (is_combinator(i_char + 1) || i_char.checked_sub(1).is_some_and(&is_combinator));
        if !is_beside_combinator {
            out.push(character);
        }
    }

    js_trim(&out).to_owned()
}

fn is_word_byte(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || byte == b'_'
}

/// `.replaceAll(/:global\(([^()]*)\)/gu, "$1").replaceAll(/:global\b\s*/gu, "")`.
pub(crate) fn strip_globals(text: &str) -> String {
    let mut unwrapped = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(found) = rest.find(GLOBAL_CALL) {
        let after = rest.get(found + GLOBAL_CALL.len()..).unwrap_or("");
        let close = after.find([')', '(']);
        let inner_end = close.filter(|end| after.as_bytes().get(*end) == Some(&b')'));
        let Some(end) = inner_end else {
            unwrapped.push_str(rest.get(..=found).unwrap_or(""));
            rest = rest.get(found + 1..).unwrap_or("");
            continue;
        };

        unwrapped.push_str(rest.get(..found).unwrap_or(""));
        unwrapped.push_str(after.get(..end).unwrap_or(""));
        rest = after.get(end + 1..).unwrap_or("");
    }

    unwrapped.push_str(rest);
    remove_bare_globals(&unwrapped, |after| {
        after
            .as_bytes()
            .first()
            .is_none_or(|next| !is_word_byte(*next))
    })
}

/// Removes every `:global` that `is_bare` accepts the rest after, and the whitespace after it.
pub(crate) fn remove_bare_globals(text: &str, is_bare: impl Fn(&str) -> bool) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(found) = rest.find(GLOBAL) {
        let after = rest.get(found + GLOBAL.len()..).unwrap_or("");
        if !is_bare(after) {
            out.push_str(rest.get(..=found).unwrap_or(""));
            rest = rest.get(found + 1..).unwrap_or("");
            continue;
        }

        out.push_str(rest.get(..found).unwrap_or(""));
        rest = after.trim_start_matches(is_js_space);
    }

    out.push_str(rest);
    out
}
