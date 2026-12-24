//! What kind of content a file is, and the module that starts a page.

use std::path::Path;

pub(super) const JAVASCRIPT: &str = "text/javascript; charset=utf-8";

pub(super) const JSON: &str = "application/json";
pub(super) const CSS: &str = "text/css; charset=utf-8";

pub(super) fn content_type(file: &Path) -> &'static str {
    let extension = file.extension().and_then(|extension| extension.to_str());
    match extension.unwrap_or_default() {
        "js" | "mjs" | "ts" | "mts" => JAVASCRIPT,
        "html" => "text/html; charset=utf-8",
        "css" => CSS,
        "json" => JSON,
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        "mp3" => "audio/mpeg",
        "mp4" => "video/mp4",
        "wasm" => "application/wasm",
        _ => "application/octet-stream",
    }
}

/// What a page's script URL answers: the client, which runs the module and keeps it current.
pub(super) fn bootstrap(path: &str) -> String {
    let path = serde_json::Value::String(path.to_owned());
    format!("import {{ start }} from \"/@web-hot/client.js\";\nstart({{ url: import.meta.url, path: {path} }});\n")
}
