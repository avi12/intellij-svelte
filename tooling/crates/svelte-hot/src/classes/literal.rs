//! Values as the JavaScript literals the rewritten module holds.

use serde::Serialize;

/// A value as a JavaScript literal.
pub(super) fn literal<T: Serialize + ?Sized>(value: &T) -> serde_json::Result<String> {
    serde_json::to_string(value)
}

/// The symbol every version of a module gets for `text`.
pub(super) fn symbol_of(text: &str) -> serde_json::Result<String> {
    Ok(format!("Symbol.for({})", literal(text)?))
}
