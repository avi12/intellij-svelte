//! A locale's `messages.json` in the `chrome.i18n` shape, its keys in the order JavaScript gives an
//! object's keys.

use std::ops::Deref;

use indexmap::IndexMap;
use serde::{Deserialize, Deserializer, Serialize};

/// The most substitutions a message takes: `$1` to `$9`.
pub const SUBSTITUTION_LIMIT: usize = 9;

/// An object's entries in JavaScript's key order: keys that are array indices first, ascending,
/// then the others as written.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(transparent)]
pub struct JsMap<V>(IndexMap<String, V>);

/// Whether a key is an array index, which JavaScript lists ahead of the other keys.
fn index_of(key: &str) -> Option<u32> {
    let is_canonical = key == "0" || (!key.starts_with('0') && !key.is_empty());
    let is_digits = key.bytes().all(|byte| byte.is_ascii_digit());
    if !(is_canonical && is_digits) {
        return None;
    }
    key.parse::<u32>().ok().filter(|index| *index != u32::MAX)
}

impl<V> JsMap<V> {
    /// The entries, put in JavaScript's key order.
    pub fn new(mut entries: IndexMap<String, V>) -> Self {
        if entries.keys().any(|key| index_of(key).is_some()) {
            entries
                .sort_by_cached_key(|key, _value| index_of(key).map_or((1, 0), |index| (0, index)));
        }
        Self(entries)
    }
}

impl<V> Default for JsMap<V> {
    fn default() -> Self {
        Self(IndexMap::new())
    }
}

impl<V> Deref for JsMap<V> {
    type Target = IndexMap<String, V>;

    fn deref(&self) -> &Self::Target {
        &self.0
    }
}

impl<'de, V: Deserialize<'de>> Deserialize<'de> for JsMap<V> {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        IndexMap::deserialize(deserializer).map(Self::new)
    }
}

/// A placeholder of a message: `$name$` in the message stands for its content.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Placeholder {
    /// What `$name$` becomes; it may hold `$1` to `$9`.
    pub content: String,
    /// An example for translators.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub example: Option<String>,
}

/// One message of a catalog.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CatalogEntry {
    /// The text, with `$1` to `$9`, `$name$` placeholders and `$$` for a dollar sign.
    pub message: String,
    /// A note for translators.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    /// The placeholders the message names.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub placeholders: Option<JsMap<Placeholder>>,
}

impl CatalogEntry {
    /// An entry with only a message.
    pub fn new(message: impl Into<String>) -> Self {
        Self {
            message: message.into(),
            description: None,
            placeholders: None,
        }
    }

    /// The texts that may hold slots: the message, then each placeholder's content.
    pub(crate) fn texts(&self) -> impl Iterator<Item = &str> {
        let contents = self.placeholders.iter().flat_map(|placeholders| {
            placeholders
                .values()
                .map(|placeholder| placeholder.content.as_str())
        });
        std::iter::once(self.message.as_str()).chain(contents)
    }
}

/// A locale's messages by name.
pub type Catalog = JsMap<CatalogEntry>;

/// Every locale's catalog, by the locale's folder name.
pub type Catalogs = JsMap<Catalog>;

#[cfg(test)]
mod tests {
    use crate::i18n::catalog::Catalog;

    #[test]
    fn index_keys_come_first_like_a_javascript_object() {
        let catalog: Catalog = serde_json::from_str(
            r#"{"b":{"message":"b"},"10":{"message":"x"},"2":{"message":"y"},"02":{"message":"z"}}"#,
        )
        .unwrap();
        assert_eq!(catalog.keys().collect::<Vec<_>>(), ["2", "10", "b", "02"]);
    }
}
