//! What is read from and nudged in the build folders.

use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use crate::host::snapshot::files_under;

const LOADED_STAMP: &str = "intellij-svelte-loaded";
const SPLIT_JARS: [&str; 2] = ["-base.jar", "-instrumented.jar"];
const AGENT_JAR: &str = "hotswap-agent.jar";

pub(super) fn sandbox_folder(host_directory: &Path) -> PathBuf {
    host_directory.join(".intellijPlatform").join("sandbox")
}

/// The plugin's jar `composedJar` wrote, beside the build's intermediate ones and the agent's.
pub(crate) fn composed_jar(host_directory: &Path) -> Option<PathBuf> {
    files_under(&host_directory.join("build").join("libs"))
        .into_iter()
        .find(|jar| {
            let name = jar.file_name().and_then(|name| name.to_str());
            name.is_some_and(|name| {
                let is_split = SPLIT_JARS.iter().any(|suffix| name.ends_with(suffix));
                let is_jar = jar.extension().is_some_and(|found| found == "jar");
                is_jar && name != AGENT_JAR && !is_split
            })
        })
}

pub(crate) fn millis(time: SystemTime) -> u128 {
    time.duration_since(UNIX_EPOCH)
        .map_or(0, |since| since.as_millis())
}

fn modified_ms(file: &Path) -> Option<u128> {
    std::fs::metadata(file)
        .and_then(|found| found.modified())
        .ok()
        .map(millis)
}

/// When the host of a sandbox last reported that it loaded.
pub(crate) fn load_stamp_ms(host_directory: &Path) -> Option<u128> {
    files_under(&sandbox_folder(host_directory))
        .iter()
        .filter(|file| file.file_name().is_some_and(|name| name == LOADED_STAMP))
        .filter_map(|file| modified_ms(file))
        .max()
}

/// The jars of the plugin in the sandbox's plugins folder.
fn plugin_jars(host_directory: &Path) -> impl Iterator<Item = PathBuf> {
    files_under(&sandbox_folder(host_directory))
        .into_iter()
        .filter(|file| {
            let is_installed = file
                .components()
                .any(|part| part.as_os_str() == "plugins_runIde");
            is_installed && file.extension().is_some_and(|found| found == "jar")
        })
}

pub(crate) fn jar_times_ms(host_directory: &Path) -> Vec<u128> {
    plugin_jars(host_directory)
        .filter_map(|jar| modified_ms(&jar))
        .collect()
}

/// Bumps the jars' modification time: the IDE reloads on a jar changed in place.
pub(crate) fn touch_jars(host_directory: &Path) {
    let now = SystemTime::now();
    for jar in plugin_jars(host_directory) {
        // A jar that cannot be touched is nudged again later
        let _ = std::fs::File::options()
            .append(true)
            .open(jar)
            .and_then(|file| file.set_modified(now));
    }
}
