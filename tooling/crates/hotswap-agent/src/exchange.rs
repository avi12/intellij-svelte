//! The files of an exchange folder, through which `dev` (`host-hot`) hands the agent a rebuilt jar
//! and reads its answer. Both sides name them from here.

use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// How often the agent looks at a folder.
pub const INTERVAL: Duration = Duration::from_millis(500);
/// The path of the plugin's jar the IDE loads, written by `dev`.
pub const INSTALLED_FILE: &str = "installed.txt";
/// The rebuilt jar `dev` hands over.
pub const NEXT_FILE: &str = "next.jar";
/// A jar being written, renamed to [`NEXT_FILE`] once whole.
pub const PENDING_FILE: &str = "next.jar.tmp";
/// The agent's answer: `<stamp> ok <what it did>` or `<stamp> failed <reason> <detail>`, then
/// for a swap that held classes one line each: [`HELD_PREFIX`]`<internal name> <why>`.
pub const ANSWER_FILE: &str = "result.txt";
/// Begins a line of the answer naming a class the swap held, which the next build tries again.
pub const HELD_PREFIX: &str = "held ";
/// Touched while an agent watches the folder.
pub const ALIVE_FILE: &str = "alive";
/// Why an agent did not start.
pub const FAILED_FILE: &str = "failed.txt";
/// Held by the one JVM that acts for the folder, until it exits.
pub const OWNER_LOCK: &str = "owner.lock";
/// Held in the test IDE's folder while that IDE runs.
pub const IDE_LOCK: &str = "ide.lock";
/// The test IDE's folder of plugins that joined later, each file naming an exchange folder.
pub const GUESTS: &str = "guests";
/// The folder inside an exchange folder the frontend of split mode follows it through.
pub const FRONTEND: &str = "frontend";
/// The prefix of the agent's argument in the frontend of split mode: `follow:<exchange>`.
pub const FOLLOW_PREFIX: &str = "follow:";

/// The plugin's jar the IDE loads, when `dev` named one that exists.
pub fn installed_jar(folder: &Path) -> Option<PathBuf> {
    let named = fs::read_to_string(folder.join(INSTALLED_FILE)).ok()?;
    let jar = PathBuf::from(named.trim());
    jar.exists().then_some(jar)
}

/// The folder of a plugin whose jar is in its `lib`.
pub(crate) fn plugin_folder_of(jar: &Path) -> Option<&Path> {
    jar.parent()?.parent()
}

/// Milliseconds since the epoch, as the answer's stamp and Java's `FileTime.toMillis` give them.
pub fn millis(time: SystemTime) -> u128 {
    time.duration_since(UNIX_EPOCH)
        .map_or(0, |since| since.as_millis())
}

/// When a file was last written, if it exists.
pub(crate) fn modified(file: &Path) -> Option<SystemTime> {
    fs::metadata(file).and_then(|found| found.modified()).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_installed_jar_is_named_only_when_it_exists() -> std::io::Result<()> {
        let folder = tempfile::tempdir()?;
        assert_eq!(installed_jar(folder.path()), None);
        let jar = folder.path().join("plugin").join("lib").join("plugin.jar");
        fs::write(
            folder.path().join(INSTALLED_FILE),
            format!("{}\n", jar.display()),
        )?;
        assert_eq!(installed_jar(folder.path()), None);
        fs::create_dir_all(jar.parent().unwrap_or(folder.path()))?;
        fs::write(&jar, "jar")?;
        assert_eq!(installed_jar(folder.path()), Some(jar.clone()));
        assert_eq!(
            plugin_folder_of(&jar),
            Some(folder.path().join("plugin").as_path())
        );
        Ok(())
    }
}
