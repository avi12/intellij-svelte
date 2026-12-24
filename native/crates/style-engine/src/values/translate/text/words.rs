//! The shapes the values of text properties share: one keyword, words of several groups, a length.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::color::argb;
use crate::values::read::{length_percentage, LengthPercentage};
use crate::values::value::{parse_color, split_value};
use crate::values::Translation;

const CURRENT_COLOR: &str = "currentcolor";

/// Reads the part of a shorthand that is one longhand's.
pub(super) type Reading = fn(&str) -> Translation;

/// A style object from its keys.
pub(super) fn keys<const COUNT: usize>(entries: [(&'static str, WireValue); COUNT]) -> JsObject {
    let mut object = JsObject::new();
    for (key, value) in entries {
        object.insert(key, value);
    }

    object
}

pub(super) fn text(value: impl Into<String>) -> WireValue {
    WireValue::Text(value.into())
}

pub(super) fn unsupported(value: &str, list: &[&str]) -> String {
    format!(
        "\"{value}\" is not supported (supported: {})",
        list.join(", ")
    )
}

/// One word of a list, written as it is.
pub(super) fn one_of(list: &[&'static str], key: &'static str, value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    list.iter()
        .find(|word| **word == lower)
        .map(|word| keys([(key, text(*word))]))
        .ok_or_else(|| unsupported(value, list))
}

/// One keyword of `list`. The first is what every text starts with, so it takes the key back.
pub(super) fn choice(list: &[&'static str], key: &'static str, value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let place = list
        .iter()
        .position(|word| *word == lower)
        .ok_or_else(|| unsupported(value, list))?;
    let is_initial = place == 0;
    let written = if is_initial {
        WireValue::Null
    } else {
        text(lower)
    };
    Ok(keys([(key, written)]))
}

/// The words of a value when each is in one of `groups` and no two are of the same one.
pub(super) fn words_of(groups: &[&[&'static str]], value: &str) -> Option<Vec<&'static str>> {
    let mut taken = Vec::new();
    let mut found = Vec::new();
    for part in split_value(value) {
        let lower = part.to_lowercase();
        let (i_group, word) = groups.iter().enumerate().find_map(|(i_group, group)| {
            let word = group.iter().find(|word| **word == lower)?;
            Some((i_group, *word))
        })?;
        if taken.contains(&i_group) {
            return None;
        }

        taken.push(i_group);
        found.push(word);
    }

    (!found.is_empty()).then_some(found)
}

/// A length or a percentage as the host reads it.
pub(super) fn length(value: &str) -> Option<LengthPercentage> {
    length_percentage(&js_trim(value).to_lowercase())
}

/// A color as the whole number of its alpha, red, green and blue bytes.
pub(crate) fn color_number(value: &str) -> Option<f64> {
    argb(&parse_color(value)?).map(f64::from)
}

/// A color of a text's own; `currentColor` is the text's, which is what the host takes without one.
pub(super) fn own_color(key: &'static str, value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_of_the_text = lower == CURRENT_COLOR;
    if is_of_the_text {
        return Ok(keys([(key, WireValue::Null)]));
    }

    parse_color(&lower)
        .map(|color| keys([(key, text(color))]))
        .ok_or_else(|| format!("\"{value}\" is not a color"))
}

/// The text of one CSS string or identifier.
pub(super) fn unquoted(word: &str) -> &str {
    let word = js_trim(word);
    ['"', '\'']
        .into_iter()
        .find_map(|quote| word.strip_prefix(quote)?.strip_suffix(quote))
        .unwrap_or(word)
}
