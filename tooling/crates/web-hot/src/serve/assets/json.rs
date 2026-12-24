//! JSON files as modules.

use std::collections::BTreeSet;
use std::fmt::Write;

use serde::de::{IgnoredAny, MapAccess, Visitor};
use serde::{Deserialize, Deserializer};

use crate::error::Result;

/// The keys of an object, whose values are left unread: one may be a string that is no Unicode.
#[derive(Default)]
struct Keys(BTreeSet<String>);

impl<'de> Deserialize<'de> for Keys {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> std::result::Result<Self, D::Error> {
        deserializer.deserialize_map(KeysVisitor)
    }
}

struct KeysVisitor;

impl<'de> Visitor<'de> for KeysVisitor {
    type Value = Keys;

    fn expecting(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str("an object")
    }

    fn visit_map<A: MapAccess<'de>>(self, mut map: A) -> std::result::Result<Keys, A::Error> {
        let mut keys = BTreeSet::new();
        while let Some((key, IgnoredAny)) = map.next_entry()? {
            keys.insert(key);
        }
        Ok(Keys(keys))
    }
}

/// The value, as every document gives it: an object literal would take a `__proto__` key for the
/// prototype.
fn parsed(source: &str) -> Result<String> {
    serde_json::from_str::<IgnoredAny>(source)?;
    Ok(format!("JSON.parse({})", serde_json::to_string(source)?))
}

/// The module of `with { type: "json" }`, which has a default export alone.
pub(crate) fn typed(source: &str) -> Result<String> {
    Ok(format!("export default {};\n", parsed(source)?))
}

/// The value as the default export, and a named export per key that is a name.
pub(crate) fn module(source: &str) -> Result<String> {
    let mut code = format!(
        "const value = {};\nexport default value;\n",
        parsed(source)?
    );
    // Any other value has no keys
    let Keys(keys) = serde_json::from_str(source).unwrap_or_default();
    let named = keys.iter().filter(|key| is_name(key) && *key != "default");
    for (i_key, key) in named.enumerate() {
        let quoted = serde_json::to_string(key)?;
        // A string takes a reserved word too. Writing to a string cannot fail
        let _ = writeln!(
            code,
            "const key{i_key} = value[{quoted}];\nexport {{ key{i_key} as {quoted} }};"
        );
    }
    Ok(code)
}

/// Whether an import can name the key without a string.
fn is_name(key: &str) -> bool {
    let is_start = |next: char| next.is_alphabetic() || matches!(next, '_' | '$');
    let mut characters = key.chars();
    let starts = characters.next().is_some_and(is_start);
    starts && characters.all(|next| is_start(next) || next.is_numeric())
}

#[cfg(test)]
mod tests {
    use crate::serve::assets::json::{module, typed};

    #[test]
    fn json_keys_that_are_names_are_exports() {
        let code = module(r#"{"a":1,"b-c":2,"default":3,"if":4}"#).unwrap();
        assert!(code.contains("export { key0 as \"a\" };"), "{code}");
        assert!(code.contains("export { key1 as \"if\" };"), "{code}");
        assert!(
            !code.contains("\"b-c\" }") && !code.contains("as \"default\""),
            "{code}"
        );
    }

    #[test]
    fn json_is_parsed_as_it_is_written() {
        for source in [r#"{"__proto__":{"a":1}}"#, r#"["\ud800"]"#, "1"] {
            let code = typed(source).unwrap();
            let quoted = serde_json::to_string(source).unwrap();
            assert_eq!(code, format!("export default JSON.parse({quoted});\n"));
        }
        assert!(typed("{").is_err());
    }
}
