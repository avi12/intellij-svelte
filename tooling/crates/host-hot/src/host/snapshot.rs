//! What the host project is made of: its sources and resources, and the files that configure its
//! build.

use std::collections::BTreeMap;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::{Path, PathBuf};

use crate::contract::{LSP_FOLDER, PLUGIN_XML_FILE, RESOURCES, TEXTMATE_FOLDER};

const SOURCES: &str = "src";
const ROOT_FILES: [&str; 3] = [
    "build.gradle.kts",
    "settings.gradle.kts",
    "gradle.properties",
];

/// The host project's files by `/` separated path, each with a digest of its content.
pub(crate) type Snapshot = BTreeMap<String, u64>;

#[derive(Debug, Default, Clone)]
pub(crate) struct Host {
    pub(crate) snapshot: Snapshot,
    /// The text of plugin.xml, empty when there is none yet.
    pub(crate) descriptor: String,
}

/// Every file under a folder, at any depth; none when there is no such folder.
pub(crate) fn files_under(folder: &Path) -> Vec<PathBuf> {
    let mut found = Vec::new();
    let mut folders = vec![folder.to_path_buf()];
    while let Some(next) = folders.pop() {
        let Ok(entries) = std::fs::read_dir(next) else {
            continue;
        };
        for entry in entries.flatten() {
            if entry.file_type().is_ok_and(|kind| kind.is_dir()) {
                folders.push(entry.path());
                continue;
            }
            found.push(entry.path());
        }
    }
    found
}

fn digest(bytes: &[u8]) -> u64 {
    let mut hasher = DefaultHasher::new();
    bytes.hash(&mut hasher);
    hasher.finish()
}

pub(crate) fn read(host_directory: &Path) -> Host {
    // Languages ship these beside the jars, and a development run reads them from the host project
    let folders = [SOURCES, TEXTMATE_FOLDER, LSP_FOLDER];
    let files = folders
        .iter()
        .flat_map(|folder| files_under(&host_directory.join(folder)))
        .chain(ROOT_FILES.iter().map(|file| host_directory.join(file)));
    let snapshot = files
        .filter_map(|file| {
            // A file a regeneration removed is a change, and is simply absent
            let bytes = std::fs::read(&file).ok()?;
            let relative = file.strip_prefix(host_directory).ok()?;
            let slashed = relative.to_string_lossy().replace('\\', "/");
            Some((slashed, digest(&bytes)))
        })
        .collect();
    let descriptor = host_directory.join(RESOURCES).join(PLUGIN_XML_FILE);
    Host {
        snapshot,
        descriptor: std::fs::read_to_string(descriptor).unwrap_or_default(),
    }
}
