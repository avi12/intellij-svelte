//! What a panel does with content larger than it.

use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::translate::{impossible_value, single};
use crate::values::value::split_value;
use crate::values::Translation;

/// The values of `overflow`, and what each is sent as: `overlay` is a name `auto` had.
const OVERFLOWS: [(&str, &str); 5] = [
    ("hidden", "hidden"),
    ("clip", "clip"),
    ("scroll", "scroll"),
    ("auto", "auto"),
    ("overlay", "auto"),
];

const AXES: usize = 2;

/// Why content is never painted outside its panel.
pub(crate) const IMPOSSIBLE_OVERFLOWS: [(&str, &str); 1] = [(
    "visible",
    "Swing clips every element to its own bounds, so overflowing content is cut as with hidden: give the panel a padding, or write overflow: initial to take a scroll bar back out",
)];

fn overflow_of(word: &str) -> Option<WireValue> {
    OVERFLOWS
        .iter()
        .find(|(written, _)| *written == word)
        .map(|(_, sent)| WireValue::Text((*sent).to_owned()))
}

fn refusal(value: &str) -> String {
    impossible_value("overflow", value).map_or_else(
        || format!("\"{value}\" is not supported (supported: hidden, clip, scroll, auto)"),
        |reason| format!("\"{value}\" cannot work here: {reason}"),
    )
}

/// `overflow`: one word for both axes, or one across and one down.
pub(crate) fn overflow(value: &str) -> Translation {
    let words = split_value(&value.to_lowercase());
    let sent: Vec<WireValue> = words.iter().filter_map(|word| overflow_of(word)).collect();
    let is_usable = (1..=AXES).contains(&words.len()) && sent.len() == words.len();
    let axes = sent.first().zip(sent.last()).filter(|_| is_usable);
    let Some((across, down)) = axes else {
        return Err(refusal(value));
    };
    let mut object = JsObject::new();
    object.insert(wire::OVERFLOW_X, across.clone());
    object.insert(wire::OVERFLOW_Y, down.clone());
    Ok(object)
}

fn along(key: &'static str, value: &str) -> Translation {
    let sent = overflow_of(value.trim().to_lowercase().as_str()).ok_or_else(|| refusal(value))?;
    single(key, sent)
}

/// `overflow-x`, and `overflow-inline`.
pub(crate) fn overflow_x(value: &str) -> Translation {
    along(wire::OVERFLOW_X, value)
}

/// `overflow-y`, and `overflow-block`.
pub(crate) fn overflow_y(value: &str) -> Translation {
    along(wire::OVERFLOW_Y, value)
}
