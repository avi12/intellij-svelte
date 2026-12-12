//! The `style` attribute's object as JavaScript holds it: keys in insertion order (an integer key
//! first, ascending), `null` as a value that takes a key back out, and `JSON.stringify` to send it.

use std::borrow::Cow;
use std::fmt::Write as _;

use crate::javascript::number::format_number;

const FIRST_PRINTABLE: u32 = 0x20;

/// A key of a style object: a fixed wire key, or a keyframe offset written out.
pub type Key = Cow<'static, str>;

/// One value of a style object.
#[derive(Debug, Clone, PartialEq)]
pub enum WireValue {
    /// Takes the key back out.
    Null,
    /// A number: px, a weight, a share.
    Number(f64),
    /// A keyword, a color, a family.
    Text(String),
    /// A list of words: the columns of a grid, the transitions, an easing.
    List(Vec<String>),
    /// A nested object: the parts, the keyframes.
    Object(JsObject),
    /// A true or a false.
    Bool(bool),
    /// A list of any values: the layers of a background, the stops of a gradient.
    Array(Vec<WireValue>),
}

/// An object with JavaScript's key order.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct JsObject {
    entries: Vec<(Key, WireValue)>,
}

impl JsObject {
    /// An empty object.
    pub fn new() -> Self {
        Self::default()
    }

    /// The value of a key.
    pub fn get(&self, key: &str) -> Option<&WireValue> {
        self.entries
            .iter()
            .find(|(name, _)| name == key)
            .map(|(_, value)| value)
    }

    /// Sets a key: an existing key keeps its place, a new one goes last.
    pub fn insert(&mut self, key: impl Into<Key>, value: WireValue) {
        let key = key.into();
        if let Some(entry) = self.entries.iter_mut().find(|(name, _)| *name == key) {
            entry.1 = value;
            return;
        }

        self.entries.push((key, value));
    }

    /// Deletes a key, and returns what it held.
    pub fn remove(&mut self, key: &str) -> Option<WireValue> {
        let index = self.entries.iter().position(|(name, _)| name == key)?;
        Some(self.entries.remove(index).1)
    }

    /// `Object.assign(self, other)`.
    pub fn assign(&mut self, other: &Self) {
        for (key, value) in &other.entries {
            self.insert(key.clone(), value.clone());
        }
    }

    /// Whether the object has no key.
    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    /// The entries in insertion order.
    pub fn iter(&self) -> impl Iterator<Item = (&Key, &WireValue)> {
        self.entries.iter().map(|(key, value)| (key, value))
    }

    /// Keeps the entries `keep` says yes to.
    pub fn retain(&mut self, mut keep: impl FnMut(&str, &WireValue) -> bool) {
        self.entries.retain(|(key, value)| keep(key, value));
    }

    /// `JSON.stringify(self)`.
    pub fn to_json(&self) -> String {
        let mut out = String::new();
        self.write_json(&mut out);
        out
    }

    fn write_json(&self, out: &mut String) {
        let mut integers: Vec<(u32, &Key, &WireValue)> = self
            .entries
            .iter()
            .filter_map(|(key, value)| array_index(key).map(|index| (index, key, value)))
            .collect();
        integers.sort_by_key(|(index, _, _)| *index);
        let named = self
            .entries
            .iter()
            .filter(|(key, _)| array_index(key).is_none());
        out.push('{');
        let ordered = integers.into_iter().map(|(_, key, value)| (key, value));
        for (i_entry, (key, value)) in ordered
            .chain(named.map(|(key, value)| (key, value)))
            .enumerate()
        {
            let is_later = i_entry > 0;
            if is_later {
                out.push(',');
            }

            write_string(key, out);
            out.push(':');
            value.write_json(out);
        }

        out.push('}');
    }
}

impl WireValue {
    fn write_json(&self, out: &mut String) {
        match self {
            Self::Number(number) if number.is_finite() => out.push_str(&format_number(*number)),
            Self::Null | Self::Number(_) => out.push_str("null"),
            Self::Text(text) => write_string(text, out),
            Self::List(items) => {
                out.push('[');
                for (i_item, item) in items.iter().enumerate() {
                    let is_later = i_item > 0;
                    if is_later {
                        out.push(',');
                    }

                    write_string(item, out);
                }

                out.push(']');
            }
            Self::Object(object) => object.write_json(out),
            Self::Bool(is_true) => out.push_str(if *is_true { "true" } else { "false" }),
            Self::Array(items) => {
                out.push('[');
                for (i_item, item) in items.iter().enumerate() {
                    let is_later = i_item > 0;
                    if is_later {
                        out.push(',');
                    }

                    item.write_json(out);
                }

                out.push(']');
            }
        }
    }
}

/// A canonical array index (`0`, `12`, never `012`), which JavaScript lists before the other keys.
pub fn array_index(key: &str) -> Option<u32> {
    let is_canonical = !key.is_empty()
        && key.bytes().all(|byte| byte.is_ascii_digit())
        && (key == "0" || !key.starts_with('0'));
    if !is_canonical {
        return None;
    }

    key.parse::<u32>().ok().filter(|index| *index < u32::MAX)
}

fn write_string(text: &str, out: &mut String) {
    out.push('"');
    for character in text.chars() {
        match character {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\u{8}' => out.push_str("\\b"),
            '\u{c}' => out.push_str("\\f"),
            control if u32::from(control) < FIRST_PRINTABLE => {
                let _ = write!(out, "\\u{:04x}", u32::from(control));
            }
            other => out.push(other),
        }
    }

    out.push('"');
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_integer_keys_first_as_javascript() {
        let mut object = JsObject::new();
        object.insert("100", WireValue::Number(1.0));
        object.insert("color", WireValue::Text("#ff0000".to_owned()));
        object.insert("0", WireValue::Number(2.0));
        object.insert("12.5", WireValue::Null);
        assert_eq!(
            object.to_json(),
            r##"{"0":2,"100":1,"color":"#ff0000","12.5":null}"##
        );
    }
}
