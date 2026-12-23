//! The small structures the host reads in place of words: tagged objects, lengths and points.

pub(crate) mod basic;
mod outline;
mod path_data;
mod shape_function;

use crate::javascript::object::{JsObject, WireValue};
use crate::values::read::{length_percentage, LengthPercentage};

const PERCENT: f64 = 100.0;

/// The keys of an object, in the order they are written.
pub(crate) type Entries = Vec<(&'static str, WireValue)>;

/// An object of these keys.
pub(crate) fn object(entries: Entries) -> WireValue {
    let mut found = JsObject::new();
    for (key, value) in entries {
        found.insert(key, value);
    }

    WireValue::Object(found)
}

/// An object whose `kind` says which one it is.
pub(crate) fn tagged(kind: &str, entries: Entries) -> WireValue {
    let mut all: Entries = vec![("kind", WireValue::Text(kind.to_owned()))];
    all.extend(entries);
    object(all)
}

/// A keyword as the host reads it.
pub(crate) fn text(word: &str) -> WireValue {
    WireValue::Text(word.to_owned())
}

/// A length in px or a share, `{amount, isShare}`, a share as a fraction of one; what is a
/// calculation of both is the host's `LengthPercentage`.
pub(crate) fn measure(length: &LengthPercentage) -> WireValue {
    let plain = |amount: f64, is_share: bool| {
        object(vec![
            ("amount", WireValue::Number(amount)),
            ("isShare", WireValue::Bool(is_share)),
        ])
    };
    match (length.pixels(), length.percentage()) {
        (Some(pixels), _) => plain(pixels, false),
        (None, Some(percentage)) => plain(percentage / PERCENT, true),
        (None, None) => length.to_wire(),
    }
}

/// The [`measure`] of a word that is a length, a percentage or a calculation of both.
pub(crate) fn measured(word: &str) -> Option<WireValue> {
    length_percentage(word).map(|length| measure(&length))
}

/// The [`measure`] of a word, unless it is below zero.
pub(crate) fn measured_size(word: &str) -> Option<WireValue> {
    length_percentage(word)
        .filter(|length| !length.is_negative())
        .map(|length| measure(&length))
}

/// A position as `{x, y}` of lengths.
pub(crate) fn point([x, y]: &[LengthPercentage; 2]) -> WireValue {
    object(vec![("x", measure(x)), ("y", measure(y))])
}
