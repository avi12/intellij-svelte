//! The shape of CSS text: where its strings, escapes, comments and brackets end, so that no reader
//! ever splits inside one of them.

mod names;

use names::MOST_ESCAPE_DIGITS;
pub(crate) use names::{identifier, is_identifier, string_text, unescaped};

use crate::javascript::number::js_trim;

const URL: &[u8] = b"url(";

/// One byte that is outside every string, escape and unquoted `url()`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Mark {
    pub(crate) index: usize,
    pub(crate) byte: u8,
    /// How many brackets are open around it; a bracket itself counts as outside its pair.
    pub(crate) depth: usize,
}

/// Walks the bytes of a text that mean something to its structure.
#[derive(Debug, Clone)]
pub(crate) struct Marks<'a> {
    bytes: &'a [u8],
    index: usize,
    depth: usize,
}

/// The marks of a text, from its start.
pub(crate) fn marks(text: &str) -> Marks<'_> {
    marks_from(text, 0)
}

/// The marks of a text from an index on, as if nothing was open there.
pub(crate) fn marks_from(text: &str, start: usize) -> Marks<'_> {
    Marks {
        bytes: text.as_bytes(),
        index: start,
        depth: 0,
    }
}

// The index after the string whose quote is at `open`.
fn after_string(bytes: &[u8], open: usize) -> usize {
    let quote = bytes.get(open).copied();
    let mut index = open + 1;
    while let Some(byte) = bytes.get(index).copied() {
        let is_escape = byte == b'\\';
        if is_escape {
            index += 2;
            continue;
        }

        index += 1;
        let is_close = Some(byte) == quote;
        if is_close {
            break;
        }
    }

    index.min(bytes.len())
}

// The index after the escape whose backslash is at `open`: one character, or up to six hexadecimal
// digits and the space that ends them.
fn after_escape(bytes: &[u8], open: usize) -> usize {
    let rest = bytes.get(open + 1..).unwrap_or_default();
    let digits = rest
        .iter()
        .take(MOST_ESCAPE_DIGITS)
        .take_while(|byte| byte.is_ascii_hexdigit())
        .count();
    let has_digits = digits > 0;
    if !has_digits {
        return open + 2;
    }

    let has_space = rest.get(digits).is_some_and(u8::is_ascii_whitespace);
    open + 1 + digits + usize::from(has_space)
}

// The index after an unquoted `url(...)` that starts at `start`, `None` when there is none.
fn after_url(bytes: &[u8], start: usize) -> Option<usize> {
    let is_inside_name = start
        .checked_sub(1)
        .and_then(|before| bytes.get(before))
        .is_some_and(|before| before.is_ascii_alphanumeric() || matches!(before, b'-' | b'_'));
    let is_call = bytes
        .get(start..start + URL.len())
        .is_some_and(|word| word.eq_ignore_ascii_case(URL));
    let is_url = is_call && !is_inside_name;
    if !is_url {
        return None;
    }

    let inside = start + URL.len();
    let rest = bytes.get(inside..)?;
    let first = rest.iter().find(|byte| !byte.is_ascii_whitespace())?;
    let is_quoted = matches!(first, b'"' | b'\'') || rest.starts_with(b"var(");
    if is_quoted {
        return None;
    }

    let length = rest.iter().position(|byte| *byte == b')')?;
    Some(inside + length + 1)
}

impl Iterator for Marks<'_> {
    type Item = Mark;

    fn next(&mut self) -> Option<Mark> {
        loop {
            let index = self.index;
            let byte = self.bytes.get(index).copied()?;
            match byte {
                b'\\' => {
                    self.index = after_escape(self.bytes, index);
                    continue;
                }
                b'"' | b'\'' => {
                    self.index = after_string(self.bytes, index);
                    continue;
                }
                b'u' | b'U' => {
                    if let Some(after) = after_url(self.bytes, index) {
                        self.index = after;
                        continue;
                    }
                }
                _ => {}
            }

            self.index += 1;
            let is_close = matches!(byte, b')' | b']' | b'}');
            if is_close {
                self.depth = self.depth.saturating_sub(1);
            }

            let depth = self.depth;
            let is_open = matches!(byte, b'(' | b'[' | b'{');
            if is_open {
                self.depth += 1;
            }

            return Some(Mark { index, byte, depth });
        }
    }
}

/// The index of the bracket that closes the one at `open`, `None` when it is never closed.
pub(crate) fn closing(text: &str, open: usize) -> Option<usize> {
    marks_from(text, open)
        .skip(1)
        .find(|mark| mark.depth == 0)
        .map(|mark| mark.index)
}

/// Splits at every `separator` outside brackets and strings; each part is trimmed, none is dropped.
pub(crate) fn split_top(text: &str, separator: u8) -> Vec<&str> {
    let mut parts = Vec::new();
    let mut start = 0;
    for mark in marks(text) {
        let is_separator = mark.depth == 0 && mark.byte == separator;
        if is_separator {
            parts.push(js_trim(text.get(start..mark.index).unwrap_or_default()));
            start = mark.index + 1;
        }
    }

    parts.push(js_trim(text.get(start..).unwrap_or_default()));
    parts
}

/// [`split_top`] at the commas, without the empty parts.
pub(crate) fn split_list(text: &str) -> Vec<&str> {
    let mut parts = split_top(text, b',');
    parts.retain(|part| !part.is_empty());
    parts
}

/// The words of a text: split at the spaces outside brackets and strings.
pub(crate) fn words(text: &str) -> Vec<&str> {
    let mut parts = Vec::new();
    let mut start = 0;
    for mark in marks(text) {
        let is_space = mark.depth == 0 && mark.byte.is_ascii_whitespace();
        if is_space {
            parts.push(text.get(start..mark.index).unwrap_or_default());
            start = mark.index + 1;
        }
    }

    parts.push(text.get(start..).unwrap_or_default());
    parts.retain(|part| !part.is_empty());
    parts
}

/// The text a pair of parentheses holds, when the pair is the whole text.
pub(crate) fn parenthesized(text: &str) -> Option<&str> {
    let is_open = text.starts_with('(');
    let close = is_open.then(|| closing(text, 0)).flatten()?;
    let is_whole = close + 1 == text.len();
    is_whole.then(|| text.get(1..close)).flatten()
}

/// What `name(...)` holds, when the call is the whole text; the name is matched in any case.
pub(crate) fn call_argument<'a>(text: &'a str, name: &str) -> Option<&'a str> {
    let is_named = text
        .get(..name.len())
        .is_some_and(|start| start.eq_ignore_ascii_case(name));
    is_named
        .then(|| text.get(name.len()..))
        .flatten()
        .and_then(parenthesized)
}

/// An argument without the braces that let it hold commas: `{ a, b }`.
pub(crate) fn unbraced(text: &str) -> &str {
    let is_braced = text.starts_with('{') && closing(text, 0) == Some(text.len() - 1);
    if !is_braced {
        return text;
    }

    js_trim(text.trim_start_matches('{').trim_end_matches('}'))
}

/// The text after a word at its start, in any case; `None` when a name goes on after it.
pub(crate) fn after_word<'a>(text: &'a str, word: &str) -> Option<&'a str> {
    let is_named = text
        .get(..word.len())
        .is_some_and(|start| start.eq_ignore_ascii_case(word));
    let rest = is_named.then(|| text.get(word.len()..)).flatten()?;
    let is_ended = rest.bytes().next().is_none_or(|next| {
        !(next.is_ascii_alphanumeric() || matches!(next, b'-' | b'_') || !next.is_ascii())
    });
    is_ended.then(|| js_trim(rest))
}

/// The text without its `/* comments */`, each one leaving the names around it apart.
pub(crate) fn without_comments(css: &str) -> String {
    let bytes = css.as_bytes();
    let mut out = String::with_capacity(css.len());
    let (mut index, mut copied) = (0, 0);
    while let Some(byte) = bytes.get(index).copied() {
        match byte {
            b'\\' => index += 2,
            b'"' | b'\'' => index = after_string(bytes, index),
            b'u' | b'U' => index = after_url(bytes, index).unwrap_or(index + 1),
            b'/' if bytes.get(index + 1) == Some(&b'*') => {
                out.push_str(css.get(copied..index).unwrap_or_default());
                let rest = css.get(index + 2..).unwrap_or_default();
                index = rest
                    .find("*/")
                    .map_or(css.len(), |length| index + 2 + length + 2);
                copied = index;
            }
            _ => index += 1,
        }
    }

    out.push_str(css.get(copied..).unwrap_or_default());
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_outside_brackets_strings_escapes_and_urls() {
        assert_eq!(
            split_top("a, b(c, d), 'e, f', [g=h\\,], i\\,j", b','),
            ["a", "b(c, d)", "'e, f'", "[g=h\\,]", "i\\,j"]
        );
        assert_eq!(
            split_top("url(data:image/png;base64,a'b); x", b';'),
            ["url(data:image/png;base64,a'b)", "x"]
        );
        assert_eq!(words(" a  b(c d) 'e f' "), ["a", "b(c d)", "'e f'"]);
        assert_eq!(split_top("a\\", b','), ["a\\"]);
    }

    #[test]
    fn finds_what_brackets_hold() {
        assert_eq!(closing("a(b(')')c)d", 1), Some(9));
        assert_eq!(closing("(a", 0), None);
        assert_eq!(parenthesized("(a) b"), None);
        assert_eq!(
            call_argument("Selector(.a > b)", "selector"),
            Some(".a > b")
        );
        assert_eq!(after_word("NOT (a)", "not"), Some("(a)"));
        assert_eq!(after_word("not-a", "not"), None);
    }

    #[test]
    fn leaves_comments_out_but_not_inside_strings() {
        assert_eq!(
            without_comments("a/* b */c '/* d */' url(//e/*f) /* g"),
            "ac '/* d */' url(//e/*f) "
        );
    }
}
