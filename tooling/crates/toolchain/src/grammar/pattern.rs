//! A JavaScript regular expression read with `regex-syntax`: the escapes and classes whose meaning
//! differs are rewritten first, and the flags with no meaning for a token are refused.

use regex_syntax::hir::Hir;
use regex_syntax::ParserBuilder;

use crate::grammar::input::Pattern;

const DIGIT: &str = "0-9";
const WORD: &str = "0-9A-Za-z_";
const SPACE: &str = r"\t\n\x0B\x0C\r \u{A0}\u{1680}\u{2000}-\u{200A}\u{2028}\u{2029}\u{202F}\u{205F}\u{3000}\u{FEFF}";
const ANY_BUT_LINE_ENDS: &str = r"[^\n\r\u{2028}\u{2029}]";
const ANY: &str = r"[\x00-\u{10FFFF}]";
const KEPT_FLAGS: &str = "isuv";

fn class_of(escape: char) -> Option<String> {
    let members = match escape.to_ascii_lowercase() {
        'd' => DIGIT,
        'w' => WORD,
        's' => SPACE,
        _ => return None,
    };
    let negation = if escape.is_ascii_uppercase() { "^" } else { "" };
    Some(format!("[{negation}{members}]"))
}

/// The source in `regex-syntax`'s dialect, matching what JavaScript would.
fn translate(source: &str, is_dot_all: bool) -> String {
    let mut out = String::with_capacity(source.len());
    let mut rest = source.chars().peekable();
    let mut is_in_class = false;
    let mut previous = None;
    while let Some(character) = rest.next() {
        match character {
            '\\' => match rest.next() {
                Some(escape) => match class_of(escape) {
                    Some(class) => out.push_str(&class),
                    None => out.extend(['\\', escape]),
                },
                None => out.push('\\'),
            },
            '[' if !is_in_class => {
                if rest.clone().take(2).eq(['^', ']']) {
                    rest.next();
                    rest.next();
                    out.push_str(ANY);
                } else {
                    is_in_class = true;
                    out.push('[');
                }
            }
            ']' if is_in_class => {
                is_in_class = false;
                out.push(']');
            }
            // Set operations of `regex-syntax` are plain characters in JavaScript
            '[' | '&' | '~' if is_in_class => out.extend(['\\', character]),
            '-' if is_in_class && previous == Some('-') => out.push_str(r"\-"),
            '.' if !is_in_class && !is_dot_all => out.push_str(ANY_BUT_LINE_ENDS),
            other => out.push(other),
        }
        previous = Some(character);
    }
    out
}

/// The pattern's syntax tree.
pub(super) fn parse(pattern: &Pattern) -> Result<Hir, String> {
    if let Some(flag) = pattern
        .flags
        .chars()
        .find(|flag| !KEPT_FLAGS.contains(*flag))
    {
        return Err(format!(
            "the flag \"{flag}\" means nothing for a token; keep only i, s, u or v"
        ));
    }
    let is_dot_all = pattern.flags.contains('s');
    ParserBuilder::new()
        .case_insensitive(pattern.flags.contains('i'))
        .build()
        .parse(&translate(&pattern.source, is_dot_all))
        .map_err(|error| {
            format!(
                "/{}/ is not a pattern a token can have: {error}",
                pattern.source
            )
        })
}
