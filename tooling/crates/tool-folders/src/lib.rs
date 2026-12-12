//! The folders only tools write into. No watcher or hash walk of the tooling reads one: they hold
//! no source, are large, and a running build locks and removes their files.

use std::path::PathBuf;

/// The folder intellij-svelte keeps its own files in: in a plugin (its build output, the `dev`
/// problem feed) and in the home folder (caches, the machine's problem feed).
pub const OWN_FOLDER: &str = ".intellij-svelte";

/// The machine's own folder, `~/.intellij-svelte`; none without a home folder.
pub fn machine_folder() -> Option<PathBuf> {
    std::env::home_dir().map(|home| home.join(OWN_FOLDER))
}

/// Installed packages, history, and the output of cargo, Gradle, the IDE platform plugin and
/// `prepare`, by folder name at any depth.
pub const TOOL_FOLDERS: [&str; 7] = [
    "node_modules",
    ".git",
    "target",
    ".gradle",
    ".kotlin",
    ".intellijPlatform",
    OWN_FOLDER,
];

/// The folder beside an IDE's plugins folder through which `dev` hands the IDE's hot-swap agent
/// new classes, and where that agent's library lives.
pub const HOTSWAP_FOLDER: &str = "intellij-svelte-hotswap";
