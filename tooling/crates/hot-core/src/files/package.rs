//! What an installed package is made of, which decides how its files reach a host that serves them:
//! a package of plain scripts may be bundled ahead, one with sources a compiler must see is served
//! file by file.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};
use std::time::SystemTime;

use serde_json::Value;

const MANIFEST: &str = "package.json";
const MODULES_FOLDER: &str = "node_modules";
/// The framework whose sources a package that names it ships.
const FRAMEWORK: &str = "svelte";
/// Where a manifest names that framework when its sources are for it to compile.
const DEPENDS_ON: [&str; 2] = ["peerDependencies", "dependencies"];
/// Files a bundle of scripts cannot hold.
const SOURCES: [&str; 6] = ["svelte", "css", "scss", "sass", "less", "wasm"];
const SCRIPTS: [&str; 2] = ["js", "mjs"];
/// A file named by its place beside a script, which a bundle would move away from.
const NEIGHBOUR: [&str; 2] = ["new URL(", "import.meta.url"];
const COMMENTS: [&str; 3] = ["//", "*", "/*"];

/// What a package's manifest and files say.
#[derive(Debug, Clone, Default)]
pub struct Package {
    /// The folder of its `package.json`.
    pub folder: PathBuf,
    /// The parsed `package.json`.
    pub manifest: Value,
    /// Whether it is nothing but scripts a bundler may join.
    pub is_plain: bool,
    /// Whether a module of it that nothing reads may be left out (`"sideEffects": false`).
    pub is_side_effect_free: bool,
}

/// The packages of the files asked about, each read once per version of its manifest.
#[derive(Debug, Default)]
pub struct Packages {
    read: Mutex<HashMap<PathBuf, (SystemTime, Package)>>,
}

/// Whether a condition of an `exports` map, at any depth, is the framework's.
fn has_condition(exports: &Value) -> bool {
    exports.as_object().is_some_and(|map| {
        map.iter()
            .any(|(key, value)| key == FRAMEWORK || has_condition(value))
    })
}

fn is_for_the_framework(manifest: &Value) -> bool {
    let names_it = DEPENDS_ON.iter().any(|field| {
        manifest
            .get(field)
            .and_then(|found| found.get(FRAMEWORK))
            .is_some()
    });
    names_it
        || manifest.get(FRAMEWORK).is_some()
        || manifest.get("exports").is_some_and(has_condition)
}

fn names_a_neighbour(script: &Path) -> bool {
    std::fs::read_to_string(script).is_ok_and(|code| {
        code.lines().any(|line| {
            let line = line.trim_start();
            let is_comment = COMMENTS.iter().any(|start| line.starts_with(start));
            !is_comment && NEIGHBOUR.iter().all(|part| line.contains(part))
        })
    })
}

/// Whether every file of the folder is one a bundle of scripts can do without or hold.
fn holds_only_scripts(folder: &Path) -> bool {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return false;
    };
    entries.filter_map(Result::ok).all(|entry| {
        let path = entry.path();
        if path.is_dir() {
            return entry.file_name() == MODULES_FOLDER || holds_only_scripts(&path);
        }
        let Some(extension) = path.extension().and_then(|found| found.to_str()) else {
            return true;
        };
        let is_moved = SCRIPTS.contains(&extension) && names_a_neighbour(&path);
        !SOURCES.contains(&extension) && !is_moved
    })
}

fn parse(folder: &Path) -> Package {
    let text = std::fs::read_to_string(folder.join(MANIFEST)).unwrap_or_default();
    let manifest: Value = serde_json::from_str(&text).unwrap_or_default();
    let is_plain = !is_for_the_framework(&manifest) && holds_only_scripts(folder);
    let is_side_effect_free = manifest.get("sideEffects") == Some(&Value::Bool(false));
    Package {
        folder: folder.to_path_buf(),
        manifest,
        is_plain,
        is_side_effect_free,
    }
}

/// The folder of the installed package a file is part of: the one right under `node_modules`.
fn folder_of(file: &Path) -> Option<PathBuf> {
    let mut package = file;
    loop {
        let parent = package.parent()?;
        let is_scope = parent
            .file_name()
            .and_then(|name| name.to_str())
            .is_some_and(|name| name.starts_with('@'));
        let holder = if is_scope { parent.parent()? } else { parent };
        let is_installed = holder
            .file_name()
            .is_some_and(|name| name == MODULES_FOLDER);
        if is_installed {
            return Some(package.to_path_buf());
        }
        package = parent;
    }
}

impl Packages {
    /// The installed package `file` is part of.
    pub fn package_of(&self, file: &Path) -> Option<Package> {
        let folder = folder_of(file)?;
        let written = folder.join(MANIFEST).metadata().ok()?.modified().ok()?;
        let mut read = self.read.lock().unwrap_or_else(PoisonError::into_inner);
        let known = read.get(&folder).filter(|(then, _)| *then == written);
        if let Some((_, package)) = known {
            return Some(package.clone());
        }
        let package = parse(&folder);
        read.insert(folder, (written, package.clone()));
        Some(package)
    }

    /// Whether the file is a script of a package that may be bundled ahead.
    pub fn is_bundled_ahead(&self, file: &Path) -> bool {
        let is_script = file
            .extension()
            .and_then(|found| found.to_str())
            .is_some_and(|extension| SCRIPTS.contains(&extension));
        is_script
            && self
                .package_of(file)
                .is_some_and(|package| package.is_plain)
    }
}
