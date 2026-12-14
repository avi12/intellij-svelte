//! The folders only tools write into. No watcher or hash walk of the tooling reads one: they hold
//! no source, are large, and a running build locks and removes their files.

use std::env::{join_paths, split_paths, JoinPathsError};
use std::ffi::{OsStr, OsString};
use std::path::{Path, PathBuf};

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

/// The folder beside an IDE's plugins folder where the IDE's hot-swap agent library lives, and which
/// holds one exchange folder per plugin ([`plugin_exchange`]).
pub const HOTSWAP_FOLDER: &str = "intellij-svelte-hotswap";

/// The exchange folder through which `dev` hands the IDE's agent the new classes of one plugin, and
/// reads the agent's answer. Each plugin of an IDE has its own, so two `dev` runs never share one.
pub fn plugin_exchange(plugins_folder: &Path, plugin_name: &str) -> PathBuf {
    plugins_folder
        .with_file_name(HOTSWAP_FOLDER)
        .join(plugin_name)
}

/// The agent's option: every exchange folder it watches, as a path list of the platform.
pub fn exchange_option(exchanges: &[PathBuf]) -> Result<OsString, JoinPathsError> {
    join_paths(exchanges)
}

/// The exchange folders an agent's option names.
pub fn exchanges_of(option: &OsStr) -> Vec<PathBuf> {
    split_paths(option).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn two_plugins_of_one_ide_have_exchanges_of_their_own() {
        let plugins = Path::new("ide").join("plugins");
        let first = plugin_exchange(&plugins, "first");
        let second = plugin_exchange(&plugins, "second");
        assert_ne!(first, second);
        assert_eq!(first.parent(), second.parent());
    }

    #[test]
    fn an_option_names_every_exchange_it_was_made_of() {
        let exchanges = vec![PathBuf::from("one"), PathBuf::from("two")];
        let option = exchange_option(&exchanges).unwrap();
        assert_eq!(exchanges_of(&option), exchanges);
    }
}
