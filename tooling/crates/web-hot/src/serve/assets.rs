//! The modules this server writes itself: stylesheets, JSON, and files imported for their URL.

use std::path::Path;

use crate::error::Result;

pub(crate) mod css;
pub(crate) mod css_module;
pub(crate) mod json;

const BYTE_ORDER_MARK: char = '\u{feff}';

/// A file as a module whose default export is its URL.
pub(crate) fn file_url(origin: &str, file: &str) -> Result<String> {
    let url = serde_json::to_string(&css::file_address(origin, Path::new(file), ""))?;
    Ok(format!("export default {url};\n"))
}

/// A text without its byte order mark, which says how the bytes are read and would be part of the
/// first word.
pub(crate) fn without_mark(text: &str) -> &str {
    text.strip_prefix(BYTE_ORDER_MARK).unwrap_or(text)
}
