//! The folders only tools write into. No watcher or hash walk of the tooling reads one: they hold
//! no source, are large, and a running build locks and removes their files.

/// Installed packages, history, and the output of cargo, Gradle, the IDE platform plugin and
/// `prepare`, by folder name at any depth.
pub const TOOL_FOLDERS: [&str; 7] = [
    "node_modules",
    ".git",
    "target",
    ".gradle",
    ".kotlin",
    ".intellijPlatform",
    ".intellij-svelte",
];
