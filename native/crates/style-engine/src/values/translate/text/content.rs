//! `content`: the text a `::before` or `::after` generates.

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::evaluate::{close_paren_of, name_end, string_end, top_level_arguments};
use crate::values::keys::{engine, wire};
use crate::values::read::{ident, string};
use crate::values::translate::images::image;
use crate::values::translate::single;
use crate::values::translate::text::words::keys;
use crate::values::Translation;

const OPEN_QUOTE: char = '\u{201c}';
const CLOSE_QUOTE: char = '\u{201d}';
const DECIMAL: &str = "decimal";
const REASON: &str =
    "reads strings, attr(), counter(), counters(), the quotes, pictures, none and normal, with an alternative text after a slash";

/// The text of the CSS string a value starts with, and what follows it.
pub(super) fn read_string(value: &str) -> Option<(String, &str)> {
    let end = string_end(value)?;
    Some((string(value.get(..end)?)?, value.get(end..)?))
}

/// The text of a word that is a string or a name.
pub(crate) fn string_or_name(word: &str) -> Option<String> {
    string(word).or_else(|| ident(word))
}

/// The quotes a text may take, and whether each opens and shows.
const QUOTES: [(&str, Quote); 4] = [
    ("open-quote", Quote::Open),
    ("close-quote", Quote::Close),
    ("no-open-quote", Quote::HiddenOpen),
    ("no-close-quote", Quote::HiddenClose),
];

/// A quote of `content`: which one it is depends on how many are open before it in the tree.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Quote {
    /// `open-quote`.
    Open,
    /// `close-quote`.
    Close,
    /// `no-open-quote`, which only counts.
    HiddenOpen,
    /// `no-close-quote`.
    HiddenClose,
}

/// A part of `content`.
#[derive(Debug, Clone, PartialEq)]
pub(crate) enum Piece {
    /// Text as written.
    Text(String),
    /// `counter()`, or `counters()` when there is a separator: the count's name and its style.
    Counter {
        /// The counter's name.
        name: String,
        /// What stands between the counts of `counters()`.
        separator: Option<String>,
        /// The counter style, as written.
        style: String,
    },
    /// A quote.
    Quote(Quote),
    /// A picture, as the host reads one.
    Picture(WireValue),
}

fn counter_piece(name: &str, inside: &str) -> Option<Piece> {
    let parts = top_level_arguments(inside);
    let (counter, rest) = parts.split_first()?;
    let is_joined = name == "counters";
    let (separator, rest) = if is_joined {
        let (separator, rest) = rest.split_first()?;
        let (separator, after) = read_string(js_trim(separator))?;
        if !after.is_empty() {
            return None;
        }

        (Some(separator), rest)
    } else {
        (None, rest)
    };
    let style = match rest {
        [] => DECIMAL,
        [style] => js_trim(style),
        _ => return None,
    };
    let counter = js_trim(counter);
    let is_name = !counter.is_empty() && !counter.contains(char::is_whitespace);
    is_name.then(|| Piece::Counter {
        name: counter.to_owned(),
        separator,
        style: style.to_owned(),
    })
}

fn read_piece(rest: &str) -> Option<(Piece, &str)> {
    if let Some((text, after)) = read_string(rest) {
        return Some((Piece::Text(text), after));
    }

    let end = name_end(rest);
    let word = rest.get(..end)?;
    let after = rest.get(end..)?;
    if !after.starts_with('(') {
        let (_, quote) = QUOTES
            .iter()
            .find(|(name, _)| word.eq_ignore_ascii_case(name))?;
        return Some((Piece::Quote(*quote), after));
    }

    let close = close_paren_of(rest, end);
    let after = rest.get(close + 1..)?;
    let inside = rest.get(end + 1..close)?;
    let lower = word.to_lowercase();
    let piece = match lower.as_str() {
        // An element's own attributes were written as strings; this one is on none.
        "attr" => Piece::Text(String::new()),
        "counter" | "counters" => counter_piece(&lower, inside)?,
        _ => Piece::Picture(image(rest.get(..=close)?).ok()?),
    };
    Some((piece, after))
}

fn read_pieces(value: &str) -> Option<Vec<Piece>> {
    let mut rest = js_trim(value);
    let mut pieces = Vec::new();
    while !rest.is_empty() {
        let (piece, after) = read_piece(rest)?;
        pieces.push(piece);
        rest = js_trim(after);
    }

    (!pieces.is_empty()).then_some(pieces)
}

/// The value before the slash of an alternative text, and what follows it.
fn split_alternative(value: &str) -> (&str, Option<&str>) {
    let mut cursor = 0;
    while let Some(rest) = value.get(cursor..).filter(|rest| !rest.is_empty()) {
        if rest.starts_with('/') {
            return (value.get(..cursor).unwrap_or_default(), rest.get(1..));
        }

        let string = string_end(rest).unwrap_or(0);
        let call = rest.starts_with('(').then(|| close_paren_of(rest, 0) + 1);
        let next = rest.chars().next().map_or(1, char::len_utf8);
        cursor += string.max(call.unwrap_or(0)).max(next);
    }

    (value, None)
}

/// The pieces of a `content` and of its alternative text, `None` when it says nothing to show.
pub(crate) fn pieces_of(value: &str) -> Option<(Vec<Piece>, Vec<Piece>)> {
    let (shown, alternative) = split_alternative(value);
    let alternative = match alternative {
        Some(alternative) => read_pieces(alternative)?,
        None => Vec::new(),
    };
    Some((read_pieces(shown)?, alternative))
}

/// Whether a `content` is one picture, which on an element itself takes the place of its text.
pub(crate) fn is_picture(value: &str) -> bool {
    pieces_of(value).is_some_and(|(pieces, _)| matches!(pieces.as_slice(), [Piece::Picture(_)]))
}

/// `content`: strings, counters, quotes and pictures; `none` and `normal` generate nothing.
pub(crate) fn content(value: &str) -> Translation {
    let value = js_trim(value);
    if matches!(value, "none" | "normal") {
        return single(wire::CONTENT, WireValue::Null);
    }

    let (pieces, alternative) = pieces_of(value).ok_or_else(|| REASON.to_owned())?;
    let mut text = String::new();
    let mut is_plain = alternative.is_empty();
    for piece in &pieces {
        match piece {
            Piece::Text(part) => text.push_str(part),
            Piece::Quote(Quote::Open) => text.push(OPEN_QUOTE),
            Piece::Quote(Quote::Close) => text.push(CLOSE_QUOTE),
            _ => {}
        }
        is_plain &= matches!(piece, Piece::Text(_));
    }

    let mut object = keys([(wire::CONTENT, WireValue::Text(text))]);
    if !is_plain {
        // Counted once the whole tree is styled: the engine replaces it with what is shown.
        object.insert(engine::CONTENT_VALUE, WireValue::Text(value.to_owned()));
    }

    Ok(object)
}

#[cfg(test)]
mod tests {
    use crate::javascript::object::WireValue;
    use crate::values::keys::wire;
    use crate::values::translate::text::content::content;

    fn text_of(value: &str) -> Option<WireValue> {
        content(value).ok()?.get(wire::CONTENT).cloned()
    }

    #[test]
    fn joins_strings_and_reads_escapes() {
        let expected = WireValue::Text("\u{2022} a\"b\u{201c}".to_owned());
        assert_eq!(text_of(r#""\2022  " 'a"b' open-quote"#), Some(expected));
        assert_eq!(text_of("none"), Some(WireValue::Null));
        assert!(content("counter(a b)").is_err());
    }
}
