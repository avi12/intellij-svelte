//! Lists and counters: what is counted, how a count is written, and which quotes a text takes.
//! Only the engine reads these: the host gets the text they come to.

use crate::javascript::number::{js_number, js_trim};
use crate::javascript::object::WireValue;
use crate::values::evaluate::{close_paren_of, name_end};
use crate::values::keys::engine;
use crate::values::translate::images::image;
use crate::values::translate::text::content::read_string;
use crate::values::translate::text::words::{keys, text, Reading};
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";
const AUTO: &str = "auto";
const DISC: &str = "disc";
const REVERSED: &str = "reversed(";
const POSITIONS: [&str; 2] = ["inside", "outside"];
const PAIR: usize = 2;

/// One counter a declaration names, and its number when it gives one.
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Counted {
    /// The counter's name.
    pub(crate) name: String,
    /// The number written after it.
    pub(crate) number: Option<i64>,
    /// Whether it counts down from how many there are.
    pub(crate) is_reversed: bool,
}

fn whole_number(word: &str) -> Option<i64> {
    word.strip_prefix('+').unwrap_or(word).parse().ok()
}

fn is_name(word: &str) -> bool {
    let is_reserved = matches!(word.to_lowercase().as_str(), NONE | "inherit" | "initial");
    let starts_well = word
        .chars()
        .next()
        .is_some_and(|first| !first.is_ascii_digit());
    name_end(word) == word.len() && starts_well && !is_reserved
}

/// The counters of a `counter-reset`, `counter-increment` or `counter-set`.
pub(crate) fn counted(value: &str) -> Option<Vec<Counted>> {
    let mut found: Vec<Counted> = Vec::new();
    for word in split_value(value) {
        if let Some(number) = whole_number(&word) {
            let last = found.last_mut().filter(|last| last.number.is_none())?;
            last.number = Some(number);
            continue;
        }

        let reversed = word
            .strip_prefix(REVERSED)
            .and_then(|inside| inside.strip_suffix(')'));
        let name = js_trim(reversed.unwrap_or(&word));
        if !is_name(name) {
            return None;
        }

        found.push(Counted {
            name: name.to_owned(),
            number: None,
            is_reversed: reversed.is_some(),
        });
    }

    (!found.is_empty()).then_some(found)
}

fn counters(key: &'static str, value: &str) -> Translation {
    let value = js_trim(value);
    if value.eq_ignore_ascii_case(NONE) {
        return Ok(keys([(key, WireValue::Null)]));
    }

    counted(value)
        .filter(|found| {
            let is_reset = key == engine::COUNTER_RESET;
            is_reset || !found.iter().any(|counter| counter.is_reversed)
        })
        .map(|_| keys([(key, text(value))]))
        .ok_or_else(|| {
            format!(
                "\"{value}\" is not \"none\" or names of counters, each with a whole number or not"
            )
        })
}

/// `counter-reset`.
pub(crate) fn counter_reset(value: &str) -> Translation {
    counters(engine::COUNTER_RESET, value)
}

/// `counter-increment`.
pub(crate) fn counter_increment(value: &str) -> Translation {
    counters(engine::COUNTER_INCREMENT, value)
}

/// `counter-set`.
pub(crate) fn counter_set(value: &str) -> Translation {
    counters(engine::COUNTER_SET, value)
}

/// Whether a value is written as a counter style: a name, a string or `symbols()`.
fn is_counter_style(value: &str) -> bool {
    let is_string = read_string(value).is_some_and(|(_, rest)| rest.is_empty());
    let lower = value.to_lowercase();
    let is_symbols =
        lower.starts_with("symbols(") && close_paren_of(value, "symbols".len()) + 1 == value.len();
    is_string || is_symbols || is_name(value)
}

/// `list-style-type`: the mark before a list item, or how its number is written.
pub(crate) fn list_style_type(value: &str) -> Translation {
    let value = js_trim(value);
    if value.eq_ignore_ascii_case(NONE) {
        return Ok(keys([(engine::LIST_STYLE_TYPE, text(NONE))]));
    }

    is_counter_style(value)
        .then(|| keys([(engine::LIST_STYLE_TYPE, text(value))]))
        .ok_or_else(|| format!("\"{value}\" is not none, a counter style, a string or symbols()"))
}

/// `list-style-position`: whether the mark is a part of the text or stands before the box.
pub(crate) fn list_style_position(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    if POSITIONS.contains(&lower.as_str()) {
        return Ok(keys([(engine::LIST_STYLE_POSITION, text(lower))]));
    }

    Err(format!("\"{value}\" is not inside or outside"))
}

/// `list-style-image`: a picture in place of the mark.
pub(crate) fn list_style_image(value: &str) -> Translation {
    image(value).map(|picture| keys([(engine::LIST_STYLE_IMAGE, picture)]))
}

/// `list-style`: a type, a position and a picture, each left out at its first value.
pub(crate) fn list_style(value: &str) -> Translation {
    let unreadable =
        || format!("\"{value}\" is not a type, a position and a picture of list-style");
    let mut object = keys([
        (engine::LIST_STYLE_TYPE, text(DISC)),
        (engine::LIST_STYLE_POSITION, text("outside")),
        (engine::LIST_STYLE_IMAGE, WireValue::Null),
    ]);
    let mut taken: Vec<&str> = Vec::new();
    for part in split_value(value) {
        let is_none = part.eq_ignore_ascii_case(NONE);
        let readers: [(&str, Reading); 3] = [
            (engine::LIST_STYLE_POSITION, list_style_position),
            (engine::LIST_STYLE_IMAGE, list_style_image),
            (engine::LIST_STYLE_TYPE, list_style_type),
        ];
        let found = readers
            .into_iter()
            .filter(|(key, _)| !(is_none && *key == engine::LIST_STYLE_IMAGE))
            .find_map(|(key, read)| Some((key, read(&part).ok()?)));
        let (key, written) = found.ok_or_else(unreadable)?;
        if taken.contains(&key) {
            return Err(unreadable());
        }

        taken.push(key);
        object.assign(&written);
    }

    if taken.is_empty() {
        return Err(unreadable());
    }

    Ok(object)
}

/// The pairs of quotes of a `quotes` list, `None` when it is not one.
pub(crate) fn quote_pairs(value: &str) -> Option<Vec<[String; PAIR]>> {
    let mut rest = js_trim(value);
    let mut pairs = Vec::new();
    while !rest.is_empty() {
        let (open, after) = read_string(rest)?;
        let (close, after) = read_string(js_trim(after))?;
        pairs.push([open, close]);
        rest = js_trim(after);
    }

    (!pairs.is_empty()).then_some(pairs)
}

/// `quotes`: the pairs `open-quote` and `close-quote` take, one for each depth.
pub(crate) fn quotes(value: &str) -> Translation {
    let value = js_trim(value);
    let lower = value.to_lowercase();
    let is_auto = lower == AUTO;
    if is_auto {
        return Ok(keys([(engine::QUOTES, WireValue::Null)]));
    }

    let is_readable = lower == NONE || quote_pairs(value).is_some();
    is_readable
        .then(|| keys([(engine::QUOTES, text(value))]))
        .ok_or_else(|| format!("\"{value}\" is not auto, none or pairs of strings"))
}

/// `initial-letter`: how many lines the first letter is tall, and how many it sinks.
pub(crate) fn initial_letter(value: &str) -> Translation {
    use crate::values::keys::wire;

    let unreadable = || {
        format!("\"{value}\" is not \"normal\" or a number of lines, then how many the letter sinks, drop or raise")
    };
    let parts = split_value(&value.to_lowercase());
    let words: Vec<&str> = parts.iter().map(String::as_str).collect();
    let is_normal = words == ["normal"];
    if is_normal {
        return Ok(keys([(wire::INITIAL_LETTER, WireValue::Null)]));
    }

    let (size, sink) = match words.as_slice() {
        [size] | [size, "drop"] | ["drop", size] => (js_number(size), None),
        [size, "raise"] | ["raise", size] => (js_number(size), Some(1.0)),
        [size, sink] => (
            js_number(size),
            Some(js_number(sink)).filter(|sink| *sink >= 1.0 && sink.fract() == 0.0),
        ),
        _ => return Err(unreadable()),
    };
    let is_sized = size >= 1.0;
    let is_readable = is_sized && (sink.is_some() || words.len() == 1 || words.contains(&"drop"));
    if !is_readable {
        return Err(unreadable());
    }

    let sink = sink.unwrap_or_else(|| size.floor());
    Ok(keys([(
        wire::INITIAL_LETTER,
        WireValue::Array(vec![WireValue::Number(size), WireValue::Number(sink)]),
    )]))
}
