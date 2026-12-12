//! A component's `<style>` reaches only that component's elements: every compound of its selectors
//! asks for the file's scope class (`svelte-<hash>`), except what `:global` escapes, as Svelte does.

use crate::javascript::number::js_trim;
use crate::selectors::{collapse, remove_bare_globals, split_list};
use crate::stylesheet::declarations::cut;

// The base the hash is written in, as `hash.toString(36)`.
const HASH_BASE: u32 = 36;
const HASH_RADIX: u64 = 36;
const HASH_SEED: u64 = 5381;
const HASH_MULTIPLIER: u64 = 33;
const HASH_MODULUS: u64 = 1 << 32;
const GLOBAL_CALL: &str = ":global(";
const GLOBAL_WORD: &str = ":global";
const ROOT: &str = ":root";

/// The scope class of a file: `svelte-` and a hash of its path, as the build names it.
pub fn scope_class_of(file: &str) -> String {
    let mut hash = HASH_SEED;
    for character in file.replace('\\', "/").chars() {
        hash = (hash * HASH_MULTIPLIER + u64::from(u32::from(character))) % HASH_MODULUS;
    }

    let mut digits = Vec::new();
    loop {
        let digit = u32::try_from(hash % HASH_RADIX)
            .ok()
            .and_then(|value| char::from_digit(value, HASH_BASE));
        digits.push(digit.unwrap_or('0'));
        hash /= HASH_RADIX;
        let is_done = hash == 0;
        if is_done {
            break;
        }
    }

    let written: String = digits.into_iter().rev().collect();
    format!("svelte-{written}")
}

// The index after the `)` that closes the `(` at `open`.
fn close_of(text: &str, open: usize) -> usize {
    let mut depth = 0_i32;
    for (i_byte, byte) in text.bytes().enumerate().skip(open) {
        match byte {
            b'(' => depth += 1,
            b')' => depth -= 1,
            _ => {}
        }

        let is_closed = depth == 0;
        if is_closed {
            return i_byte + 1;
        }
    }

    text.len()
}

// The compounds and combinators of a complex selector, as written.
fn parts_of(selector: &str) -> Vec<String> {
    let mut parts: Vec<String> = Vec::new();
    let mut current = String::new();
    let mut depth = 0_i32;
    let trimmed = js_trim(selector);
    let mut characters = trimmed.chars().peekable();
    while let Some(character) = characters.next() {
        match character {
            '(' | '[' => depth += 1,
            ')' | ']' => depth -= 1,
            _ => {}
        }

        let is_attribute_operator = character == '~' && characters.peek() == Some(&'=');
        let is_break =
            depth == 0 && !is_attribute_operator && matches!(character, ' ' | '>' | '+' | '~');
        if !is_break {
            current.push(character);
            continue;
        }

        if !current.is_empty() {
            parts.push(std::mem::take(&mut current));
        }

        parts.push(character.to_string());
    }

    if !current.is_empty() {
        parts.push(current);
    }

    let mut kept: Vec<String> = Vec::with_capacity(parts.len());
    let mut is_after_space = false;
    for part in parts {
        let is_space = part == " ";
        let is_repeat = is_space && is_after_space;
        is_after_space = is_space;
        if !is_repeat {
            kept.push(part);
        }
    }

    kept
}

// `:global(.a)` inside a compound keeps the `.a` and no scope.
fn unwrap_global(compound: &str) -> String {
    let mut text = compound.to_owned();
    while let Some(index) = text.find(GLOBAL_CALL) {
        let open = index + GLOBAL_WORD.len();
        let end = close_of(&text, open);
        let inner = cut(&text, open + 1, end.saturating_sub(1));
        text = format!(
            "{}{inner}{}",
            text.get(..index).unwrap_or(""),
            text.get(end..).unwrap_or("")
        );
    }

    text
}

fn scope_selector(selector: &str, scope: &str) -> String {
    let mut is_global = false;
    let mut written = String::new();
    for part in parts_of(selector) {
        let is_combinator = matches!(part.as_str(), " " | ">" | "+" | "~");
        let is_kept = is_combinator || is_global;
        if is_kept {
            written.push_str(&part);
            continue;
        }

        let is_bare_global = part == GLOBAL_WORD;
        if is_bare_global {
            is_global = true;
            continue;
        }

        let is_whole_global =
            part.starts_with(GLOBAL_CALL) && close_of(&part, GLOBAL_WORD.len()) == part.len();
        written.push_str(&unwrap_global(&part));
        let is_unscoped = is_whole_global || part.starts_with(ROOT);
        if !is_unscoped {
            written.push('.');
            written.push_str(scope);
        }
    }

    collapse(&written)
}

fn unwrap_all(selector: &str) -> String {
    remove_bare_globals(&unwrap_global(selector), |after| {
        after
            .as_bytes()
            .first()
            .is_none_or(|next| !(next.is_ascii_alphanumeric() || *next == b'_' || *next == b'-'))
    })
}

/// Adds the scope class to every compound of a selector list that `:global` does not escape:
/// `.a > button` becomes `.a.svelte-x>button.svelte-x`; with no scope the list is only unwrapped.
pub fn scope_selector_list(text: &str, scope: Option<&str>) -> String {
    let scope = scope.filter(|class| !class.is_empty());
    let selectors: Vec<String> = split_list(text)
        .into_iter()
        .map(|selector| match scope {
            Some(class) => scope_selector(selector, class),
            None => unwrap_all(selector),
        })
        .collect();
    selectors.join(", ")
}
