//! What is read from the build folders.

use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use crate::host::snapshot::files_under;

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
