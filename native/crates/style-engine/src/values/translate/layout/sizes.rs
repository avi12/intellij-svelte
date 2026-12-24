//! Widths, heights and `flex-basis`: a length, a share of the panel, or what the content asks for.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::{engine, wire};
use crate::values::read::{length_percentage, number_or_percentage, ratio, LengthPercentage};
use crate::values::translate::placement::anchor_lengths::{sized_length, Axis};
use crate::values::translate::single;
use crate::values::Translation;

const AUTO: &str = "auto";
const NONE: &str = "none";
const CONTENT: &str = "content";
const ANY: &str = "any";
const STRETCH: &str = "stretch";
const FIT_CONTENT: &str = "fit-content(";
const CALC_SIZE: &str = "calc-size(";
const WHOLE: &str = "100%";

/// The sizes a content has, and what the older names of the browsers stand for.
const INTRINSIC: [(&str, &str); 6] = [
    ("min-content", "min-content"),
    ("max-content", "max-content"),
    ("fit-content", "fit-content"),
    (STRETCH, STRETCH),
    ("-webkit-fill-available", STRETCH),
    ("-moz-available", STRETCH),
];

fn intrinsic(word: &str) -> Option<&'static str> {
    INTRINSIC
        .iter()
        .find(|(written, _)| *written == word)
        .map(|(_, sent)| *sent)
}

fn length(text: &str, axis: Axis) -> Option<LengthPercentage> {
    sized_length(text, axis).filter(|length| !length.is_negative())
}

// A size that is a word or a function of the content, as the host reads it
fn of_content(text: &str, axis: Axis) -> Option<String> {
    if let Some(word) = intrinsic(text) {
        return Some(word.to_owned());
    }

    if let Some(limit) = argument_of(text, FIT_CONTENT) {
        return Some(format!("{FIT_CONTENT}{})", length(limit, axis)?));
    }

    calculated(argument_of(text, CALC_SIZE)?, axis)
}

fn argument_of<'text>(text: &'text str, call: &str) -> Option<&'text str> {
    text.strip_prefix(call)?.strip_suffix(')')
}

// `calc-size(auto, size * 0.5)`: the host reads `size` as all of what the basis comes to.
fn calculated(arguments: &str, axis: Axis) -> Option<String> {
    let parts = top_level_arguments(arguments);
    let [basis, calculation] = parts.as_slice() else {
        return None;
    };
    let is_mixed = calculation.contains('%');
    if is_mixed {
        return None;
    }

    let basis = match *basis {
        AUTO | ANY | CONTENT => AUTO.to_owned(),
        written => of_content(written, axis)
            .or_else(|| length(written, axis).map(|found| found.to_string()))?,
    };
    let shares = with_size_as_whole(calculation);
    let worked = length_percentage(&format!("calc({shares})"))?;
    Some(format!("{CALC_SIZE}{basis}, {worked})"))
}

fn with_size_as_whole(calculation: &str) -> String {
    let is_word = |character: char| character.is_ascii_alphanumeric() || character == '-';
    let mut out = String::new();
    let mut rest = calculation;
    while let Some(start) = rest.find(is_word) {
        let (before, from) = rest.split_at(start);
        let end = from
            .find(|character| !is_word(character))
            .unwrap_or(from.len());
        let (word, after) = from.split_at(end);
        out.push_str(before);
        let is_size = word == "size";
        out.push_str(if is_size { WHOLE } else { word });
        rest = after;
    }

    out + rest
}

/// `width` and the others. A percentage goes to its own key when the property has one, which an
/// animation moves; any other size that is not px is sent as a text.
pub(crate) fn size(
    key: &'static str,
    percent_key: Option<&'static str>,
    value: &str,
) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_open = lower == AUTO || (lower == NONE && key.starts_with("max"));
    let mut object = JsObject::new();
    object.insert(key, WireValue::Null);
    if let Some(percent_key) = percent_key {
        object.insert(percent_key, WireValue::Null);
    }

    if is_open {
        return Ok(object);
    }

    // An anchor's name has a case, so what is measured on one is read as written
    let axis = Axis::of_key(key);
    let Some(length) = length(js_trim(value), axis) else {
        let written = of_content(&lower, axis).ok_or_else(|| refusal(key, value))?;
        object.insert(key, WireValue::Text(written));
        return Ok(object);
    };
    match (percent_key, length.percentage()) {
        (Some(percent_key), Some(share)) => object.insert(percent_key, WireValue::Number(share)),
        _ => object.insert(key, length.to_wire()),
    }

    Ok(object)
}

fn refusal(key: &str, value: &str) -> String {
    let open = if key.starts_with("max") { NONE } else { AUTO };
    format!(
        "\"{value}\" is not a size: a length, a percentage, \"{open}\", \"min-content\", \"max-content\", \"fit-content\", \"stretch\", or calc-size() without a percentage"
    )
}

/// The size `flex-basis` names, null for `auto`; `None` for a value that is none.
pub(super) fn basis(text: &str) -> Option<WireValue> {
    let lower = js_trim(text).to_lowercase();
    match lower.as_str() {
        AUTO => return Some(WireValue::Null),
        CONTENT => return Some(WireValue::Text(lower)),
        _ => {}
    }

    length(&lower, Axis::Across)
        .map(|found| found.to_wire())
        .or_else(|| of_content(&lower, Axis::Across).map(WireValue::Text))
}

/// `flex-basis`: what a child's length starts from on its line.
pub(crate) fn flex_basis(value: &str) -> Translation {
    basis(value).map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not a basis: a length, a percentage, \"auto\", \"content\", \"min-content\", \"max-content\" or \"fit-content\""
            ))
        },
        |size| single(wire::FLEX_BASIS, size),
    )
}

/// `aspect-ratio`: `16 / 9`, `1.5`, `auto`, or `auto` with a ratio.
pub(crate) fn aspect_ratio(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let text = lower
        .strip_prefix(AUTO)
        .or_else(|| lower.strip_suffix(AUTO))
        .map_or(lower.as_str(), js_trim);
    if text.is_empty() {
        return single(wire::ASPECT_RATIO, WireValue::Null);
    }

    let usable = ratio(text).filter(|ratio| ratio.is_finite() && *ratio > 0.0);
    usable.map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not a ratio such as \"16 / 9\" or \"1.5\", or \"auto\""
            ))
        },
        |ratio| single(wire::ASPECT_RATIO, WireValue::Number(ratio)),
    )
}

/// `zoom`: how many times larger, a number or a percentage; `normal` and nothing at all are as it is.
pub(crate) fn zoom(value: &str) -> Translation {
    let is_natural = js_trim(value).eq_ignore_ascii_case("normal");
    if is_natural {
        return single(engine::ZOOM, WireValue::Null);
    }

    let times = number_or_percentage(value)
        .filter(|times| *times >= 0.0)
        .ok_or_else(|| {
            format!("\"{value}\" is not a zoom: a number such as 1.5, a percentage, or \"normal\"")
        })?;
    // As on the web, 0 is as it is
    let is_zoomed = times > 0.0;
    let sent = if is_zoomed {
        WireValue::Number(times)
    } else {
        WireValue::Null
    };
    single(engine::ZOOM, sent)
}
