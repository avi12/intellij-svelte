//! The comma lists of `transition-*` and `animation-*`: a list of one is written as its value, and a
//! shorter list repeats.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::Translation;

/// The values of a list, one alone written as it is.
pub(crate) fn listed(mut values: Vec<WireValue>) -> WireValue {
    let is_alone = values.len() == 1;
    match values.pop() {
        Some(only) if is_alone => only,
        Some(last) => {
            values.push(last);
            WireValue::Array(values)
        }
        None => WireValue::Null,
    }
}

/// The values [`listed`] wrote.
pub(crate) fn members_of(value: &WireValue) -> &[WireValue] {
    match value {
        WireValue::Array(items) => items,
        other => std::slice::from_ref(other),
    }
}

/// The value at an index of a list that repeats.
pub(crate) fn cycled(value: Option<&WireValue>, index: usize) -> Option<&WireValue> {
    let members = members_of(value?);
    members.get(index.checked_rem(members.len())?)
}

/// A longhand: every item of the comma list read, or the first one that is not `what`.
pub(crate) fn each(
    key: &'static str,
    value: &str,
    what: &str,
    read: impl Fn(&str) -> Option<WireValue>,
) -> Translation {
    let mut values = Vec::new();
    for item in top_level_arguments(value) {
        let Some(found) = read(item) else {
            return Err(format!("\"{item}\" is not {what}"));
        };
        values.push(found);
    }

    let mut object = JsObject::new();
    object.insert(key, listed(values));
    Ok(object)
}

/// One keyword of a list, in any case.
pub(crate) fn keyword_in(list: &[&'static str], text: &str) -> Option<&'static str> {
    let written = js_trim(text);
    list.iter()
        .find(|keyword| keyword.eq_ignore_ascii_case(written))
        .copied()
}

/// [`keyword_in`] as the host reads it.
pub(crate) fn keyword_value(list: &[&'static str], text: &str) -> Option<WireValue> {
    keyword_in(list, text).map(|keyword| WireValue::Text(keyword.to_owned()))
}
