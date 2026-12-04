//! `parseCatalog`: a `messages.json` checked the way its zod schema checks it, with the same issues
//! in the same order, so the build stops with the same message.

use std::fmt;

use indexmap::IndexMap;
use serde::de::{Deserialize, Deserializer, MapAccess, SeqAccess, Visitor};

use super::catalog::{Catalog, CatalogEntry, JsMap, Placeholder};
use crate::error::{Error, Result};
use crate::javascript::text::is_word_byte;

/// A parsed JSON value, objects in JavaScript's key order.
enum JsValue {
    Null,
    Bool,
    Number,
    String(String),
    Array,
    Object(JsMap<JsValue>),
}

impl JsValue {
    /// What zod calls the value's type in an issue.
    const fn kind(&self) -> &'static str {
        match self {
            Self::Null => "null",
            Self::Bool => "boolean",
            Self::Number => "number",
            Self::String(_) => "string",
            Self::Array => "array",
            Self::Object(_) => "object",
        }
    }
}

/// Builds a [`JsValue`]; an array's items are skipped, as no catalog field is an array.
struct JsValueVisitor;

impl<'de> Visitor<'de> for JsValueVisitor {
    type Value = JsValue;

    fn expecting(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("JSON")
    }

    fn visit_unit<E>(self) -> std::result::Result<JsValue, E> {
        Ok(JsValue::Null)
    }

    fn visit_bool<E>(self, _value: bool) -> std::result::Result<JsValue, E> {
        Ok(JsValue::Bool)
    }

    fn visit_i64<E>(self, _value: i64) -> std::result::Result<JsValue, E> {
        Ok(JsValue::Number)
    }

    fn visit_u64<E>(self, _value: u64) -> std::result::Result<JsValue, E> {
        Ok(JsValue::Number)
    }

    fn visit_f64<E>(self, _value: f64) -> std::result::Result<JsValue, E> {
        Ok(JsValue::Number)
    }

    fn visit_str<E>(self, value: &str) -> std::result::Result<JsValue, E> {
        Ok(JsValue::String(value.to_owned()))
    }

    fn visit_string<E>(self, value: String) -> std::result::Result<JsValue, E> {
        Ok(JsValue::String(value))
    }

    fn visit_seq<A: SeqAccess<'de>>(self, mut seq: A) -> std::result::Result<JsValue, A::Error> {
        while seq.next_element::<JsValue>()?.is_some() {}
        Ok(JsValue::Array)
    }

    fn visit_map<A: MapAccess<'de>>(self, mut map: A) -> std::result::Result<JsValue, A::Error> {
        let mut entries = IndexMap::new();
        while let Some((key, value)) = map.next_entry::<String, JsValue>()? {
            entries.insert(key, value);
        }
        Ok(JsValue::Object(JsMap::new(entries)))
    }
}

impl<'de> Deserialize<'de> for JsValue {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> std::result::Result<Self, D::Error> {
        deserializer.deserialize_any(JsValueVisitor)
    }
}

/// The issues found so far, each `path: message`.
#[derive(Default)]
struct Issues(Vec<String>);

impl Issues {
    fn add(&mut self, path: &[&str], message: &str) {
        self.0.push(format!("{}: {message}", path.join(".")));
    }

    fn expected(&mut self, path: &[&str], expected: &str, received: &str) {
        self.add(
            path,
            &format!("Invalid input: expected {expected}, received {received}"),
        );
    }

    /// The keys of `object` outside `known`, as one issue.
    fn unknown_keys(&mut self, path: &[&str], object: &JsMap<JsValue>, known: &[&str]) {
        let unknown: Vec<String> = object
            .keys()
            .filter(|key| !known.contains(&key.as_str()))
            .map(|key| format!("\"{key}\""))
            .collect();
        let noun = if unknown.len() == 1 { "key" } else { "keys" };
        if !unknown.is_empty() {
            self.add(
                path,
                &format!("Unrecognized {noun}: {}", unknown.join(", ")),
            );
        }
    }

    /// A required or optional string field.
    fn string(
        &mut self,
        path: &[&str],
        value: Option<&JsValue>,
        is_required: bool,
    ) -> Option<String> {
        match value {
            Some(JsValue::String(text)) => Some(text.clone()),
            None if !is_required => None,
            other => {
                self.expected(path, "string", other.map_or("undefined", JsValue::kind));
                None
            }
        }
    }
}

/// Whether a message name is `[\w@]+`.
fn is_message_name(name: &str) -> bool {
    !name.is_empty() && name.bytes().all(|byte| is_word_byte(byte) || byte == b'@')
}

fn placeholder(issues: &mut Issues, path: &[&str], value: &JsValue) -> Option<Placeholder> {
    let JsValue::Object(object) = value else {
        issues.expected(path, "object", value.kind());
        return None;
    };
    let content = issues.string(&[path, &["content"]].concat(), object.get("content"), true);
    let example = issues.string(&[path, &["example"]].concat(), object.get("example"), false);
    issues.unknown_keys(path, object, &["content", "example"]);
    Some(Placeholder {
        content: content?,
        example,
    })
}

fn placeholders(issues: &mut Issues, path: &[&str], value: &JsValue) -> Option<JsMap<Placeholder>> {
    let JsValue::Object(object) = value else {
        issues.expected(path, "record", value.kind());
        return None;
    };
    let mut out = IndexMap::with_capacity(object.len());
    for (name, value) in object.iter() {
        if let Some(found) = placeholder(issues, &[path, &[name.as_str()]].concat(), value) {
            out.insert(name.clone(), found);
        }
    }
    Some(JsMap::new(out))
}

fn entry(issues: &mut Issues, path: &[&str], value: &JsValue) -> Option<CatalogEntry> {
    let JsValue::Object(object) = value else {
        issues.expected(path, "object", value.kind());
        return None;
    };
    let message = issues.string(&[path, &["message"]].concat(), object.get("message"), true);
    let description = issues.string(
        &[path, &["description"]].concat(),
        object.get("description"),
        false,
    );
    let placeholders = object
        .get("placeholders")
        .and_then(|value| placeholders(issues, &[path, &["placeholders"]].concat(), value));
    issues.unknown_keys(path, object, &["message", "description", "placeholders"]);
    Some(CatalogEntry {
        message: message?,
        description,
        placeholders,
    })
}

/// Reads a `messages.json`: the error names the file and every issue, as `parseCatalog` does.
pub fn parse_catalog(text: &str, file: &str) -> Result<Catalog> {
    let value: JsValue = serde_json::from_str(text)?;
    let mut issues = Issues::default();
    let JsValue::Object(object) = &value else {
        issues.expected(&[], "record", value.kind());
        return Err(Error::Build(format!("{file}: {}", issues.0.join("; "))));
    };
    let mut catalog = IndexMap::with_capacity(object.len());
    for (name, value) in object.iter() {
        if !is_message_name(name) {
            issues.add(&[name], "Invalid key in record");
            continue;
        }
        if let Some(found) = entry(&mut issues, &[name], value) {
            catalog.insert(name.clone(), found);
        }
    }
    if !issues.0.is_empty() {
        return Err(Error::Build(format!("{file}: {}", issues.0.join("; "))));
    }
    Ok(JsMap::new(catalog))
}
