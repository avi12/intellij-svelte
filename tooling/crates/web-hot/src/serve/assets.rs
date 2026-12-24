//! The modules this server writes itself: stylesheets, JSON, and files imported for their URL.

use std::path::Path;

use crate::error::{Error, Result};
use crate::urls::split;

pub(crate) mod css;
pub(crate) mod css_module;
pub(crate) mod json;

const BYTE_ORDER_MARK: char = '\u{feff}';
/// The type of an import whose module is a `CSSStyleSheet`; the other one the server answers is JSON's.
const CSS: &str = "css";

/// A file as a module whose default export is its URL.
pub(crate) fn file_url(origin: &str, file: &str) -> Result<String> {
    let url = serde_json::to_string(&css::file_address(origin, Path::new(file), ""))?;
    Ok(format!("export default {url};\n"))
}

/// The module of an import `with { type: kind }}` of `file`, whose plain module has the code `code`.
pub(crate) fn typed_module(file: &str, kind: &str, code: &str) -> Result<String> {
    let refused = || {
        Error::Module(format!(
            "{file} is imported with {{ type: \"{kind}\" }}, but is not that"
        ))
    };
    let is_stylesheet = kind == CSS;
    if is_stylesheet {
        return css::constructed(code).ok_or_else(refused);
    }
    let path = Path::new(split(file).0);
    let source = std::fs::read(path).map_err(|_| refused())?;
    let text = String::from_utf8_lossy(&source);
    json::typed(without_mark(&text)).map_err(|error| Error::Module(format!("{file}: {error}")))
}

/// A text without its byte order mark, which says how the bytes are read and would be part of the
/// first word.
pub(crate) fn without_mark(text: &str) -> &str {
    text.strip_prefix(BYTE_ORDER_MARK).unwrap_or(text)
}
