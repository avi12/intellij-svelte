//! What is read from the build folders.

use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use crate::host::snapshot::files_under;

const SPLIT_JARS: [&str; 2] = ["-base.jar", "-instrumented.jar"];
const AGENT_JAR: &str = "hotswap-agent.jar";

pub(super) fn sandbox_folder(host_directory: &Path) -> PathBuf {
    host_directory.join(".intellijPlatform").join("sandbox")
}

/// The plugin's jar `composedJar` wrote last, beside the build's intermediate ones and the agent's.
/// An earlier version's jar stays in the folder, so the newest is the one just built.
pub(crate) fn composed_jar(host_directory: &Path) -> Option<PathBuf> {
    files_under(&host_directory.join("build").join("libs"))
        .into_iter()
        .filter(|jar| {
            let name = jar.file_name().and_then(|name| name.to_str());
            name.is_some_and(|name| {
                let is_split = SPLIT_JARS.iter().any(|suffix| name.ends_with(suffix));
                let is_jar = jar.extension().is_some_and(|found| found == "jar");
                is_jar && name != AGENT_JAR && !is_split
            })
        })
        .max_by_key(|jar| {
            std::fs::metadata(jar)
                .and_then(|found| found.modified())
                .ok()
        })
}

pub(crate) fn millis(time: SystemTime) -> u128 {
    time.duration_since(UNIX_EPOCH)
        .map_or(0, |since| since.as_millis())
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::thread;
    use std::time::Duration;

    use crate::jvm::attach::sandbox::*;

    const TICK: Duration = Duration::from_millis(30);

    #[test]
    fn the_jar_of_the_last_build_wins_over_an_earlier_versions() -> std::io::Result<()> {
        let host = tempfile::tempdir()?;
        let libs = host.path().join("build").join("libs");
        fs::create_dir_all(&libs)?;
        fs::write(libs.join("plugin-0.0.1.jar"), "old")?;
        thread::sleep(TICK);
        fs::write(libs.join("plugin-0.0.2.jar"), "new")?;
        fs::write(libs.join("plugin-0.0.2-base.jar"), "split")?;
        assert_eq!(
            composed_jar(host.path()),
            Some(libs.join("plugin-0.0.2.jar"))
        );
        Ok(())
    }
}
