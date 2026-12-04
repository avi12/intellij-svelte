//! JSON as JavaScript holds and writes it: an object lists its array-index keys first, ascending,
//! and `JSON.stringify` writes numbers as `String(number)` does.

use indexmap::IndexMap;
use serde::{Deserialize, Deserializer, Serialize, Serializer};
use serde_json::{Map, Value};
use style_engine::javascript::format_number;
use style_engine::javascript::object::array_index;

/// The indent `.theme.json` is written with.
const INDENT: usize = 2;

/// A JSON object, its keys in the order they were put in.
pub type Object = Map<String, Value>;

/// An object that lists its keys as JavaScript does.
#[derive(Debug, Clone, PartialEq)]
pub struct JsObject<V>(IndexMap<String, V>);

// Moves the array-index keys to the front, ascending; the others keep their order.
fn ordered<K: AsRef<str>, V>(mut entries: Vec<(K, V)>) -> Vec<(K, V)> {
    let has_index = entries
        .iter()
        .any(|(key, _)| array_index(key.as_ref()).is_some());
    if has_index {
        entries.sort_by_cached_key(|(key, _)| {
            array_index(key.as_ref()).map_or((1, 0), |index| (0, index))
        });
    }

    entries
}

impl<V> JsObject<V> {
    /// The entries, in JavaScript's key order.
    pub fn iter(&self) -> impl Iterator<Item = (&str, &V)> {
        self.0.iter().map(|(key, value)| (key.as_str(), value))
    }

    /// The value of a key.
    pub fn get(&self, key: &str) -> Option<&V> {
        self.0.get(key)
    }

    /// Whether the object has the key.
    pub fn contains_key(&self, key: &str) -> bool {
        self.0.contains_key(key)
    }

    /// Whether the object has no key.
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
}

impl<V> FromIterator<(String, V)> for JsObject<V> {
    fn from_iter<I: IntoIterator<Item = (String, V)>>(entries: I) -> Self {
        let unordered: IndexMap<String, V> = entries.into_iter().collect();
        Self(
            ordered(unordered.into_iter().collect())
                .into_iter()
                .collect(),
        )
    }
}

impl<'de, V: Deserialize<'de>> Deserialize<'de> for JsObject<V> {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let entries = IndexMap::<String, V>::deserialize(deserializer)?;
        Ok(entries.into_iter().collect())
    }
}

impl<V: Serialize> Serialize for JsObject<V> {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.collect_map(&self.0)
    }
}

/// A field that is there, `null` included: `Option` alone would read `null` as left out.
pub(crate) fn present<'de, D, T>(deserializer: D) -> Result<Option<T>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    T::deserialize(deserializer).map(Some)
}

fn push_quoted(out: &mut String, text: &str) {
    // Serialising a string cannot fail
    out.push_str(&serde_json::to_string(text).unwrap_or_default());
}

fn push_line(out: &mut String, level: Option<usize>) {
    let Some(depth) = level else {
        return;
    };
    out.push('\n');
    out.push_str(&" ".repeat(depth * INDENT));
}

// One array or object: its items between the brackets, one per line when indented.
fn push_block<T>(
    out: &mut String,
    (opening, closing): (char, char),
    items: impl IntoIterator<Item = T>,
    level: Option<usize>,
    mut push_item: impl FnMut(&mut String, T, Option<usize>),
) {
    out.push(opening);
    let inner = level.map(|depth| depth + 1);
    let mut is_empty = true;
    for item in items {
        if !is_empty {
            out.push(',');
        }

        is_empty = false;
        push_line(out, inner);
        push_item(out, item, inner);
    }

    if !is_empty {
        push_line(out, level);
    }

    out.push(closing);
}

fn push_value(out: &mut String, value: &Value, level: Option<usize>) {
    match value {
        Value::Null => out.push_str("null"),
        Value::Bool(flag) => out.push_str(if *flag { "true" } else { "false" }),
        Value::Number(number) => match number.as_f64().filter(|float| float.is_finite()) {
            Some(float) => out.push_str(&format_number(float)),
            None => out.push_str("null"),
        },
        Value::String(text) => push_quoted(out, text),
        Value::Array(items) => push_block(out, ('[', ']'), items, level, push_value),
        Value::Object(entries) => {
            let listed = ordered(entries.iter().collect());
            push_block(out, ('{', '}'), listed, level, |out, (key, item), inner| {
                push_quoted(out, key);
                out.push(':');
                if inner.is_some() {
                    out.push(' ');
                }

                push_value(out, item, inner);
            });
        }
    }
}

/// `JSON.stringify(value)`; `None` is `undefined`.
pub(crate) fn stringify(value: Option<&Value>) -> String {
    let Some(value) = value else {
        return "undefined".to_owned();
    };
    let mut out = String::new();
    push_value(&mut out, value, None);
    out
}

/// `JSON.stringify(value, null, 2)`.
pub(crate) fn stringify_indented(value: &Value) -> String {
    let mut out = String::new();
    push_value(&mut out, value, Some(0));
    out
}

/// `String(value)`.
pub(crate) fn js_string(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        Value::Array(items) => items
            .iter()
            .map(|item| {
                if item.is_null() {
                    String::new()
                } else {
                    js_string(item)
                }
            })
            .collect::<Vec<_>>()
            .join(","),
        Value::Object(_) => "[object Object]".to_owned(),
        Value::Null | Value::Bool(_) | Value::Number(_) => stringify(Some(value)),
    }
}

/// The object with its keys, and those of every object inside, in JavaScript's order.
pub(crate) fn js_ordered_object(entries: Object) -> Object {
    ordered(entries.into_iter().collect())
        .into_iter()
        .map(|(key, value)| (key, js_ordered(value)))
        .collect()
}

// The value with every object listing its keys as JavaScript does, nested ones included.
fn js_ordered(value: Value) -> Value {
    match value {
        Value::Object(entries) => Value::Object(js_ordered_object(entries)),
        Value::Array(items) => Value::Array(items.into_iter().map(js_ordered).collect()),
        other => other,
    }
}
