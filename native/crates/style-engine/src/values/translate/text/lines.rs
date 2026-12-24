//! Lines of text: their height, their indent, the spaces in them and the case they are shown in.

use crate::javascript::number::{is_decimal, js_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::translate::single;
use crate::values::translate::text::words::{keys, length, text, unsupported, words_of};
use crate::values::value::split_value;
use crate::values::Translation;

const PERCENT: f64 = 100.0;
const NORMAL: &str = "normal";
const NONE: &str = "none";
/// One case at most, and the two forms of East Asian letters.
const TRANSFORMS: &[&[&str]] = &[
    &["uppercase", "lowercase", "capitalize"],
    &["full-width"],
    &["full-size-kana"],
];
const TRANSFORM_WORDS: &[&str] = &[
    NONE,
    "uppercase",
    "lowercase",
    "capitalize",
    "full-width",
    "full-size-kana",
    "math-auto",
];
const INDENT_MODES: &[&str] = &["hanging", "each-line"];

fn line_height_keys(pixels: Option<f64>, ratio: Option<f64>) -> JsObject {
    let number = |value: Option<f64>| value.map_or(WireValue::Null, WireValue::Number);
    keys([
        (wire::LINE_HEIGHT, number(pixels)),
        (wire::LINE_HEIGHT_RATIO, number(ratio)),
    ])
}

/// `line-height`: `normal`, a number or a percentage of the font size, or a length in px.
pub(crate) fn line_height(value: &str) -> Translation {
    use crate::values::value::parse_length;

    let lower = js_trim(value).to_lowercase();
    let is_normal = lower == NORMAL;
    if is_normal {
        return Ok(line_height_keys(None, None));
    }

    if let Some(pixels) = parse_length(&lower).filter(|pixels| *pixels >= 0.0) {
        return Ok(line_height_keys(Some(pixels), None));
    }

    let (amount, scale) = lower
        .strip_suffix('%')
        .map_or((lower.as_str(), 1.0), |amount| (amount, PERCENT));
    let ratio = Some(amount)
        .filter(|amount| is_decimal(amount, true))
        .map(|amount| js_number(amount) / scale)
        .filter(|ratio| *ratio >= 0.0)
        .ok_or_else(|| {
            format!("\"{value}\" is not \"normal\", a number, a percentage or a length in px")
        })?;
    Ok(line_height_keys(None, Some(ratio)))
}

/// `text-transform`: the case the text is shown in, and wider forms of its letters.
pub(crate) fn text_transform(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_alone = matches!(lower.as_str(), NONE | "math-auto");
    if is_alone {
        return single(wire::TEXT_TRANSFORM, text(lower));
    }

    let words = words_of(TRANSFORMS, value).ok_or_else(|| unsupported(value, TRANSFORM_WORDS))?;
    single(wire::TEXT_TRANSFORM, text(words.join(" ")))
}

fn spacing(key: &'static str, value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(NORMAL) {
        return single(key, WireValue::Number(0.0));
    }

    length(value)
        .map(|length| keys([(key, length.to_wire())]))
        .ok_or_else(|| format!("\"{value}\" is not \"normal\" or a length in px"))
}

/// `word-spacing`: `normal`, or a length that widens the spaces, or narrows them below zero.
pub(crate) fn word_spacing(value: &str) -> Translation {
    spacing(wire::WORD_SPACING, value)
}

/// `letter-spacing`: `normal`, or a length, which may be negative.
pub(crate) fn letter_spacing(value: &str) -> Translation {
    spacing(wire::LETTER_SPACING, value)
}

/// `text-indent`: a length before the first line, or before all the others when it is hanging.
pub(crate) fn text_indent(value: &str) -> Translation {
    let unreadable = || {
        format!(
            "\"{value}\" is not a length in px or a percentage, with hanging or each-line after it"
        )
    };
    let mut indent = None;
    let mut modes: Vec<&str> = Vec::new();
    for part in split_value(value) {
        let lower = part.to_lowercase();
        let mode = INDENT_MODES.iter().find(|mode| **mode == lower);
        match mode {
            Some(mode) if !modes.contains(mode) => modes.push(mode),
            None if indent.is_none() => indent = Some(length(&lower).ok_or_else(unreadable)?),
            _ => return Err(unreadable()),
        }
    }

    let mut object = keys([(wire::TEXT_INDENT, indent.ok_or_else(unreadable)?.to_wire())]);
    if !modes.is_empty() {
        object.insert(wire::TEXT_INDENT_MODE, text(modes.join(" ")));
    }

    Ok(object)
}

/// `tab-size`: how many spaces a tab is as wide as, or its width in px.
pub(crate) fn tab_size(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let count = Some(lower.as_str())
        .filter(|count| is_decimal(count, true))
        .map(js_number)
        .filter(|count| *count >= 0.0);
    if let Some(count) = count {
        return single(wire::TAB_SIZE, WireValue::Number(count));
    }

    length(&lower)
        .filter(|length| !length.is_negative())
        .map(|length| keys([(wire::TAB_SIZE, text(length.to_string()))]))
        .ok_or_else(|| format!("\"{value}\" is not a number of spaces or a length"))
}
