//! Where the parts of a value's text end: strings, names, parentheses and arguments.

use crate::javascript::number::js_trim;

const ESCAPE: u8 = b'\\';

/// Where the string at the start of `text` ends, `None` when it does not start with a quote.
pub(crate) fn string_end(text: &str) -> Option<usize> {
    let bytes = text.as_bytes();
    let quote = bytes
        .first()
        .copied()
        .filter(|byte| matches!(byte, b'"' | b'\''))?;
    let mut index = 1;
    while let Some(byte) = bytes.get(index) {
        let is_end = *byte == quote;
        if is_end {
            return Some(index + 1);
        }

        let is_escaped = *byte == ESCAPE;
        index += if is_escaped { 2 } else { 1 };
    }

    Some(text.len())
}

/// Where the word at the start of `text` ends: a name, a color such as `#fff` or a number with its
/// unit; 0 when it starts with something else.
pub(crate) fn name_end(text: &str) -> usize {
    text.bytes()
        .take_while(|byte| {
            byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'#') || !byte.is_ascii()
        })
        .count()
}

// Every byte outside a string, with its place.
fn outside_strings(text: &str) -> impl Iterator<Item = (usize, u8)> + '_ {
    let mut skip_to = 0;
    text.bytes().enumerate().filter(move |(index, byte)| {
        let is_skipped = *index < skip_to;
        if is_skipped {
            return false;
        }

        if matches!(byte, b'"' | b'\'') {
            skip_to = text
                .get(*index..)
                .and_then(string_end)
                .map_or(text.len(), |end| index + end);
        }

        true
    })
}

/// The index of the `)` that closes the `(` at `open`, or the text's length.
pub(crate) fn close_paren_of(text: &str, open: usize) -> usize {
    let mut depth = 0_i32;
    for (index, byte) in outside_strings(text.get(open..).unwrap_or_default()) {
        match byte {
            b'(' => depth += 1,
            b')' => depth -= 1,
            _ => {}
        }

        let is_balanced = depth == 0;
        if is_balanced {
            return open + index;
        }
    }

    text.len()
}

/// Splits at the commas outside parentheses and strings, each part trimmed, empty parts kept.
pub(crate) fn top_level_arguments(text: &str) -> Vec<&str> {
    let mut parts = Vec::new();
    let mut depth = 0_i32;
    let mut start = 0;
    for (i_byte, byte) in outside_strings(text) {
        match byte {
            b'(' => depth += 1,
            b')' => depth -= 1,
            _ => {}
        }

        let is_separator = byte == b',' && depth == 0;
        if is_separator {
            parts.push(js_trim(text.get(start..i_byte).unwrap_or_default()));
            start = i_byte + 1;
        }
    }

    parts.push(js_trim(text.get(start..).unwrap_or_default()));
    parts
}
