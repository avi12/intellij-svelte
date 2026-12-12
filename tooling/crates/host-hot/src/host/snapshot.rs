//! What the host project is made of: its sources and resources, and the files that configure its
//! build.

use std::collections::BTreeMap;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::{Path, PathBuf};

use crate::contract::{LSP_FOLDER, PLUGIN_XML_FILE, RESOURCES, SOURCE_SETS_FILE, TEXTMATE_FOLDER};

const SOURCES: &str = "src";
const ROOT_FILES: [&str; 3] = [
    "build.gradle.kts",
    "settings.gradle.kts",
    "gradle.properties",
];

/// Where `build.gradle.kts` keeps the scripts it applies, one per concern.
const SCRIPTS_FOLDER: &str = "gradle/";
const SCRIPT_SUFFIX: &str = ".gradle.kts";

/// Whether a file is one of the scripts `build.gradle.kts` applies (the wrapper beside them is not).
pub(crate) fn is_applied_script(file: &str) -> bool {
    file.strip_prefix(SCRIPTS_FOLDER)
        .is_some_and(|name| !name.contains('/') && name.ends_with(SCRIPT_SUFFIX))
}

/// The host project's files by `/` separated path, each with a digest of its content.
pub(crate) type Snapshot = BTreeMap<String, u64>;

#[derive(Debug, Default, Clone)]
pub(crate) struct Host {
    pub(crate) snapshot: Snapshot,
    /// The text of plugin.xml, empty when there is none yet.
    pub(crate) descriptor: String,
    /// The folders the build says it compiles, where they are not under `src/<set>/kotlin` or `java`.
    pub(crate) code_folders: Vec<String>,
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

/// The folders the last build compiled, which Gradle's own source sets say: a `srcDir` anywhere.
fn compiled_folders(host_directory: &Path) -> Vec<String> {
    let text = std::fs::read_to_string(host_directory.join(SOURCE_SETS_FILE)).unwrap_or_default();
    text.lines()
        .map(str::trim)
        .filter(|line| !line.is_empty() && !line.starts_with("src/"))
        .map(str::to_owned)
        .collect()
}

pub(crate) fn read(host_directory: &Path) -> Host {
    // Languages ship these beside the jars, and a development run reads them from the host project
    let code_folders = compiled_folders(host_directory);
    let folders = [SOURCES, TEXTMATE_FOLDER, LSP_FOLDER]
        .into_iter()
        .chain(code_folders.iter().map(String::as_str));
    let files = folders
        .flat_map(|folder| files_under(&host_directory.join(folder)))
        .chain(ROOT_FILES.iter().map(|file| host_directory.join(file)))
        .chain(files_under(&host_directory.join(SCRIPTS_FOLDER)));
    let snapshot = files
        .filter_map(|file| {
            // A file a regeneration removed is a change, and is simply absent
            let bytes = std::fs::read(&file).ok()?;
            let relative = file.strip_prefix(host_directory).ok()?;
            let slashed = relative.to_string_lossy().replace('\\', "/");
            // The wrapper beside the scripts is no part of the build's code
            let is_kept = !slashed.starts_with(SCRIPTS_FOLDER) || is_applied_script(&slashed);
            is_kept.then(|| (slashed, digest(&bytes)))
        })
        .collect();
    let descriptor = host_directory.join(RESOURCES).join(PLUGIN_XML_FILE);
    Host {
        snapshot,
        descriptor: std::fs::read_to_string(descriptor).unwrap_or_default(),
        code_folders,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_scripts_the_build_applies_are_in_the_snapshot_and_the_wrapper_is_not() {
        let root = std::env::temp_dir().join(format!("host-snapshot-{}", std::process::id()));
        let scripts = root.join("gradle");
        std::fs::create_dir_all(scripts.join("wrapper")).unwrap();
        std::fs::write(scripts.join("tests.gradle.kts"), "a").unwrap();
        std::fs::write(scripts.join("wrapper/gradle-wrapper.properties"), "b").unwrap();
        std::fs::write(root.join("build.gradle.kts"), "c").unwrap();
        let found: Vec<String> = read(&root).snapshot.into_keys().collect();
        std::fs::remove_dir_all(&root).unwrap();
        assert_eq!(found, ["build.gradle.kts", "gradle/tests.gradle.kts"]);
    }
}
