//! CSS names and strings: escapes read, non-English letters allowed.

use std::borrow::Cow;

pub(super) const MOST_ESCAPE_DIGITS: usize = 6;
const HEX_RADIX: u32 = 16;
const REPLACEMENT: char = '\u{fffd}';

fn is_name_character(found: char) -> bool {
    found.is_ascii_alphanumeric() || matches!(found, '-' | '_') || !found.is_ascii()
}

// The character an escape stands for, and how many bytes it takes after its backslash.
fn escaped(after: &str) -> (Option<char>, usize) {
    let digits = after
        .bytes()
        .take(MOST_ESCAPE_DIGITS)
        .take_while(u8::is_ascii_hexdigit)
        .count();
    let is_plain = digits == 0;
    if is_plain {
        let found = after.chars().next();
        return (found, found.map_or(0, char::len_utf8));
    }

    let code = after
        .get(..digits)
        .and_then(|written| u32::from_str_radix(written, HEX_RADIX).ok())
        .filter(|code| *code != 0)
        .and_then(char::from_u32)
        .unwrap_or(REPLACEMENT);
    // One space after the digits ends them.
    let has_space = after
        .as_bytes()
        .get(digits)
        .is_some_and(u8::is_ascii_whitespace);
    (Some(code), digits + usize::from(has_space))
}

/// The text with every escape written as the character it stands for.
pub(crate) fn unescaped(text: &str) -> Cow<'_, str> {
    if !text.contains('\\') {
        return Cow::Borrowed(text);
    }

    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some((before, after)) = rest.split_once('\\') {
        out.push_str(before);
        let (found, length) = escaped(after);
        out.extend(found);
        rest = after.get(length..).unwrap_or_default();
    }

    out.push_str(rest);
    Cow::Owned(out)
}

/// The name at the start of a text and its length as written: letters of any script, digits, `-`
/// and `_`, and escapes; not a digit first.
pub(crate) fn identifier(text: &str) -> Option<(Cow<'_, str>, usize)> {
    let mut length = 0;
    while let Some(found) = text.get(length..).and_then(|rest| rest.chars().next()) {
        let is_escape = found == '\\';
        if is_escape {
            let after = text.get(length + 1..).unwrap_or_default();
            let (_, taken) = escaped(after);
            let is_broken = taken == 0;
            if is_broken {
                break;
            }

            length += 1 + taken;
            continue;
        }

        if !is_name_character(found) {
            break;
        }

        length += found.len_utf8();
    }

    let written = text.get(..length)?;
    let unsigned = written.strip_prefix('-').unwrap_or(written);
    let is_name = unsigned
        .chars()
        .next()
        .is_some_and(|first| !first.is_ascii_digit());
    is_name.then(|| (unescaped(written), length))
}

/// Whether the whole text is one name.
pub(crate) fn is_identifier(text: &str) -> bool {
    identifier(text).is_some_and(|(_, length)| length == text.len())
}

/// What a quoted string says, when the string is the whole text.
pub(crate) fn string_text(text: &str) -> Option<Cow<'_, str>> {
    let quote = text
        .chars()
        .next()
        .filter(|first| matches!(first, '"' | '\''))?;
    let inside = text.strip_prefix(quote)?.strip_suffix(quote)?;
    let is_one = !unescaped_contains(inside, quote);
    is_one.then(|| unescaped(inside))
}

fn unescaped_contains(text: &str, wanted: char) -> bool {
    let mut is_escaped = false;
    text.chars().any(|found| {
        let is_found = !is_escaped && found == wanted;
        is_escaped = !is_escaped && found == '\\';
        is_found
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_names_with_escapes_and_other_scripts() {
        let name = |text| identifier(text).map(|(name, length)| (name.into_owned(), length));
        assert_eq!(name("md\\:flex.b"), Some(("md:flex".to_owned(), 8)));
        assert_eq!(name("\\31 23 a"), Some(("123".to_owned(), 6)));
        assert_eq!(name("שלום a"), Some(("שלום".to_owned(), 8)));
        assert_eq!(name("--a b"), Some(("--a".to_owned(), 3)));
        assert_eq!(name("2a"), None);
        assert_eq!(name("-2a"), None);
        assert_eq!(name("-"), None);
        assert_eq!(name(".a"), None);
    }

    #[test]
    fn reads_a_string_that_is_the_whole_text() {
        assert_eq!(string_text("'a\\'b'").as_deref(), Some("a'b"));
        assert_eq!(string_text("\"\\2022  x\"").as_deref(), Some("\u{2022} x"));
        assert_eq!(string_text("'a' 'b'"), None);
        assert_eq!(string_text("a"), None);
    }
}
