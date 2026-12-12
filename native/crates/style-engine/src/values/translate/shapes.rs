//! The small structures the host reads in place of words: tagged objects, lengths and points.

use crate::javascript::object::{JsObject, WireValue};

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

/// A length in px or a share, from the text `length_percent` wrote: `{amount, isShare}`, a share
/// as a fraction of one.
pub(crate) fn measure(text: &str) -> Option<WireValue> {
    let (amount, is_share) = match text.strip_suffix('%') {
        Some(share) => (share.parse::<f64>().ok()? / PERCENT, true),
        None => (text.parse::<f64>().ok()?, false),
    };
    Some(object(vec![
        ("amount", WireValue::Number(amount)),
        ("isShare", WireValue::Bool(is_share)),
    ]))
}

/// A position as `{x, y}` of lengths.
pub(crate) fn point([x, y]: &[String; 2]) -> Option<WireValue> {
    Some(object(vec![("x", measure(x)?), ("y", measure(y)?)]))
}
