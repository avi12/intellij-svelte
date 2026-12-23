//! `content`: the text a `::before` or `::after` generates.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::Translation;

const ATTR_START: &str = "attr(";
const OPEN_QUOTE: char = '\u{201c}';
const CLOSE_QUOTE: char = '\u{201d}';
const MAX_ESCAPE_DIGITS: usize = 6;
const HEX_RADIX: u32 = 16;
const REASON: &str =
    "reads strings, attr(), open-quote, close-quote, none and normal (counters and pictures are not generated)";

/// The value with each `attr(name)` outside a string written as the attribute's text, quoted.
pub(crate) fn expand_attribute(value: &str, lookup: impl Fn(&str) -> Option<String>) -> String {
    let mut out = String::with_capacity(value.len());
    let mut quote = None;
    let mut is_escaped = false;
    let mut chars = value.char_indices();
    while let Some((i_byte, found)) = chars.next() {
        if let Some(open) = quote {
            out.push(found);
            let is_found_open = !is_escaped && found == open;
            if is_found_open {
                quote = None;
            }

            is_escaped = !is_escaped && found == '\\';
            continue;
        }

        let rest = value.get(i_byte..).unwrap_or("");
        let call = rest
            .strip_prefix(ATTR_START)
            .and_then(|inside| inside.split_once(')'));
        let Some((name, after)) = call else {
            if matches!(found, '"' | '\'') {
                quote = Some(found);
            }

            out.push(found);
            continue;
        };

        let text = lookup(js_trim(name)).unwrap_or_default();
        out.push('"');
        out.push_str(&text.replace('\\', "\\\\").replace('"', "\\\""));
        out.push('"');
        let resume = value.len() - after.len();
        while chars.clone().next().is_some_and(|(next, _)| next < resume) {
            chars.next();
        }
    }

    out
}

// A CSS string's text after its opening quote, and what follows the closing one.
fn read_string(text: &str, quote: char) -> Option<(String, &str)> {
    let mut out = String::new();
    let mut chars = text.char_indices().peekable();
    while let Some((i_byte, found)) = chars.next() {
        let is_found_quote = found == quote;
        if is_found_quote {
            return Some((out, text.get(i_byte + 1..)?));
        }

        let is_found_unmatched = found != '\\';
        if is_found_unmatched {
            out.push(found);
            continue;
        }

        let mut code = String::new();
        loop {
            let is_full = code.len() >= MAX_ESCAPE_DIGITS;
            if is_full {
                break;
            }

            let Some((_, digit)) = chars.next_if(|(_, next)| next.is_ascii_hexdigit()) else {
                break;
            };

            code.push(digit);
        }

        if code.is_empty() {
            out.extend(chars.next().map(|(_, next)| next));
            continue;
        }

        // One space after a hex escape ends it.
        chars.next_if(|(_, next)| *next == ' ');
        out.extend(
            u32::from_str_radix(&code, HEX_RADIX)
                .ok()
                .and_then(char::from_u32),
        );
    }

    None
}

fn written(value: WireValue) -> JsObject {
    let mut keys = JsObject::new();
    keys.insert(wire::CONTENT, value);
    keys
}

/// `content`: strings and keywords joined into one text; `none` and `normal` generate nothing.
pub(crate) fn content(value: &str) -> Translation {
    let mut rest = js_trim(value);
    if matches!(rest, "none" | "normal") {
        return Ok(written(WireValue::Null));
    }

    let mut text = String::new();
    while !rest.is_empty() {
        // `"x" / "alternative"`: the text a screen reader would say has nowhere to go.
        if rest.starts_with('/') {
            break;
        }

        let first = rest
            .chars()
            .next()
            .filter(|found| matches!(found, '"' | '\''));
        if let Some(quote) = first {
            let (part, after) = rest
                .get(1..)
                .and_then(|inside| read_string(inside, quote))
                .ok_or_else(|| REASON.to_owned())?;
            text.push_str(&part);
            rest = js_trim(after);
        } else if let Some((_, after)) = rest
            .strip_prefix(ATTR_START)
            .and_then(|inside| inside.split_once(')'))
        {
            rest = js_trim(after);
        } else if let Some(after) = rest.strip_prefix("open-quote") {
            text.push(OPEN_QUOTE);
            rest = js_trim(after);
        } else if let Some(after) = rest.strip_prefix("close-quote") {
            text.push(CLOSE_QUOTE);
            rest = js_trim(after);
        } else {
            return Err(REASON.to_owned());
        }
    }

    Ok(written(WireValue::Text(text)))
}

#[cfg(test)]
mod tests {
    use crate::javascript::object::WireValue;
    use crate::values::keys::wire;
    use crate::values::translate::text::content::{content, expand_attribute};

    fn text_of(value: &str) -> Option<WireValue> {
        content(value).ok()?.get(wire::CONTENT).cloned()
    }

    #[test]
    fn joins_strings_and_reads_escapes() {
        let expected = WireValue::Text("\u{2022} a\"b\u{201c}".to_owned());
        assert_eq!(text_of(r#""\2022  " 'a"b' open-quote"#), Some(expected));
        assert_eq!(text_of("none"), Some(WireValue::Null));
        assert!(content("counter(item)").is_err());
    }

    #[test]
    fn writes_attributes_outside_strings() {
        let expanded = expand_attribute(r#""attr(x)" attr(title)"#, |_| Some("a \"b\"".to_owned()));
        assert_eq!(
            text_of(&expanded),
            Some(WireValue::Text("attr(x)a \"b\"".to_owned()))
        );
    }
}
