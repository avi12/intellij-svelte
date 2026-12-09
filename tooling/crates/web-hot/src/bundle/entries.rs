//! The entries a package offers a page, bundled with the first build so that an import added later
//! is one the page already has, and no module runs twice.

use std::path::PathBuf;

use hot_core::Package;
use serde_json::Value;

/// The conditions of an `exports` map a page takes, most wanted first.
const CONDITIONS: [&str; 6] = [
    "browser",
    "development",
    "svelte",
    "import",
    "module",
    "default",
];
/// Parts of an export's name that are for the machine that builds, not for a page.
const NOT_FOR_PAGES: [&str; 2] = ["compiler", "server"];
const SCRIPTS: [&str; 2] = ["js", "mjs"];
const PATTERN: char = '*';

fn target(export: &Value) -> Option<&str> {
    match export {
        Value::String(path) => Some(path),
        Value::Array(choices) => choices.iter().find_map(target),
        Value::Object(map) => CONDITIONS
            .iter()
            .find_map(|condition| map.get(*condition).and_then(target)),
        _ => None,
    }
}

/// The script files the `exports` of `package` name for a page.
pub(crate) fn public_entries(package: &Package) -> Vec<PathBuf> {
    let Some(exports) = package.manifest.get("exports").and_then(Value::as_object) else {
        return Vec::new();
    };
    exports
        .iter()
        .filter(|(name, _)| {
            let is_listed = name.starts_with('.') && !name.contains(PATTERN);
            is_listed && !name.split('/').any(|part| NOT_FOR_PAGES.contains(&part))
        })
        .filter_map(|(_, export)| {
            let file = package.folder.join(target(export)?.strip_prefix("./")?);
            let extension = file.extension()?.to_str()?;
            (SCRIPTS.contains(&extension) && file.is_file()).then_some(file)
        })
        .collect()
}
