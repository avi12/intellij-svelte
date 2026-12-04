//! `parseCatalog`: a `messages.json` checked the way its zod schema checks it, with the same issues
//! in the same order, so the build stops with the same message.

use indexmap::IndexMap;
use serde::de::IgnoredAny;
use serde::Deserialize;

use crate::error::{Error, Result};
use crate::i18n::catalog::{Catalog, CatalogEntry, JsMap, Placeholder};
use crate::javascript::text::is_word_byte;

/// A parsed JSON value, objects in JavaScript's key order; only a string's text is kept, as no
/// other catalog field needs its value.
#[derive(Deserialize)]
#[serde(untagged)]
enum JsValue {
    Null,
    Bool(#[expect(dead_code, reason = "an issue names only the type")] bool),
    Number(#[expect(dead_code, reason = "an issue names only the type")] f64),
    String(String),
    Array(#[expect(dead_code, reason = "an issue names only the type")] Vec<IgnoredAny>),
    Object(JsMap<JsValue>),
}

impl JsValue {
    /// What zod calls the value's type in an issue.
    const fn kind(&self) -> &'static str {
        match self {
            Self::Null => "null",
            Self::Bool(_) => "boolean",
            Self::Number(_) => "number",
            Self::String(_) => "string",
            Self::Array(_) => "array",
            Self::Object(_) => "object",
        }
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
        let is_one = unknown.len() == 1;
        let noun = if is_one { "key" } else { "keys" };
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
