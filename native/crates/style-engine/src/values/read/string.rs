//! Strings and names with their escapes read: `"\201C"`, `ident("card-" 2)`.

use crate::javascript::number::js_trim;
use crate::values::evaluate::string_end;

const ESCAPE: char = '\\';
const MOST_HEX_DIGITS: usize = 6;
const HEX: u32 = 16;
/// What stands for a character that is not one (CSS Syntax, "Consume an escaped code point").
const REPLACEMENT: char = '\u{fffd}';

fn is_space(character: char) -> bool {
    matches!(character, ' ' | '\n' | '\t' | '\r' | '\u{c}')
}

/// The text with its escapes read: `\26` and `\26 ` are `&`, `\"` is a quote, and a line that ends
/// in a backslash goes on in the next.
pub(crate) fn unescaped(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(index) = rest.find(ESCAPE) {
        out.push_str(rest.get(..index).unwrap_or_default());
        let after = rest.get(index + 1..).unwrap_or_default();
        let digits = after
            .bytes()
            .take(MOST_HEX_DIGITS)
            .take_while(u8::is_ascii_hexdigit)
            .count();
        let is_code = digits > 0;
        if is_code {
            let code = after.get(..digits).unwrap_or_default();
            let found = u32::from_str_radix(code, HEX)
                .ok()
                .filter(|code| *code != 0)
                .and_then(char::from_u32);
            out.push(found.unwrap_or(REPLACEMENT));
            let tail = after.get(digits..).unwrap_or_default();
            rest = tail.strip_prefix(is_space).unwrap_or(tail);
            continue;
        }

        let mut characters = after.chars();
        match characters.next() {
            Some('\n') | None => {}
            Some(character) => out.push(character),
        }

        rest = characters.as_str();
    }

    out.push_str(rest);
    out
}

/// A name written so that it is read as one: what is not a letter, a digit, a dash or an underscore
/// is escaped, and so is a digit that would start it.
pub(crate) fn escaped(name: &str) -> String {
    let mut out = String::with_capacity(name.len());
    for (index, character) in name.char_indices() {
        let is_word = character.is_ascii_alphanumeric()
            || matches!(character, '-' | '_')
            || !character.is_ascii();
        let is_first_digit = index == 0 && character.is_ascii_digit();
        if is_first_digit {
            // The code of a digit is a 3 before it.
            out.push_str("\\3");
            out.push(character);
            out.push(' ');
            continue;
        }

        if !is_word {
            out.push(ESCAPE);
        }

        out.push(character);
    }

    out
}

/// The text of a quoted string, its escapes read; `None` when the value is not one string.
pub fn string(text: &str) -> Option<String> {
    let text = js_trim(text);
    let is_whole = string_end(text)? == text.len();
    let quote = text.chars().next()?;
    let inner = text.get(1..)?.strip_suffix(quote)?;
    is_whole.then(|| unescaped(inner))
}

/// A name an author chose, its escapes read; `None` for a value that is not one name.
pub fn ident(text: &str) -> Option<String> {
    let text = js_trim(text);
    let mut is_escaped = false;
    let is_name = text.chars().all(|character| {
        let is_kept = is_escaped
            || character.is_ascii_alphanumeric()
            || matches!(character, '-' | '_' | ESCAPE)
            || !character.is_ascii()
            || is_space(character);
        is_escaped = !is_escaped && character == ESCAPE;
        is_kept
    });
    let first = text.trim_start_matches('-').chars().next();
    let is_started = first.is_some_and(|first| !first.is_ascii_digit()) || text.starts_with("--");
    let name = unescaped(text);
    let has_spaces = !text.contains(ESCAPE) && name.contains(is_space);
    (is_name && is_started && !has_spaces).then_some(name)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_escapes_in_strings_and_names() {
        assert_eq!(string(r#""\201C a\"b""#).as_deref(), Some("\u{201c}a\"b"));
        assert_eq!(string(r"'\26 B'").as_deref(), Some("&B"));
        assert_eq!(string(r"'\0'").as_deref(), Some("\u{fffd}"));
        assert_eq!(string("'a' 'b'"), None);
        assert_eq!(string("a"), None);
        assert_eq!(ident("my-name").as_deref(), Some("my-name"));
        assert_eq!(ident(r"\31 st").as_deref(), Some("1st"));
        assert_eq!(ident("1st"), None);
        assert_eq!(ident("a b"), None);
    }
}
