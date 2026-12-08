//! The one test IDE of `dev --sandbox`, which several plugins share: the first run starts it as a
//! process of its own, and a later one asks it to load its plugin. The IDE's agent holds
//! `ide.lock` of its folder while it runs (`host/src/hotswap`).

use std::fs::{self, File};
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

use crate::error::{Error, Result};
use crate::host::live_apply::rename_when_free;
use crate::jvm::attach::ide::is_held;

const IDE_LOCK: &str = "ide.lock";
const GUESTS: &str = "guests";
const ANSWER_FILE: &str = "loaded.txt";
const LOADED: &str = "ok";
const ANSWER_POLL: Duration = Duration::from_millis(250);
/// What `testIdeLaunch` (`host/build.gradle.kts`) writes.
const LAUNCH_FOLDER: &str = "build/test-ide";
const JAVA_FILE: &str = "java.txt";
const ARGUMENTS_FILE: &str = "arguments.txt";
/// Where the IDE's own output goes: it has no console of `dev` to write to once `dev` ends.
const OUTPUT_FILE: &str = "ide-output.log";
#[cfg(windows)]
const DETACHED_PROCESS: u32 = 0x8;
#[cfg(windows)]
const NEW_PROCESS_GROUP: u32 = 0x200;
/// Out of the job a script runner may put its children in, which ends them with it.
#[cfg(windows)]
const BREAKAWAY_FROM_JOB: u32 = 0x0100_0000;

pub(crate) fn is_running(test_ide: &Path) -> bool {
    is_held(&test_ide.join(IDE_LOCK))
}

/// What a plugin tells the running test IDE of itself.
pub(crate) struct Guest<'a> {
    pub(crate) name: &'a str,
    pub(crate) exchange: &'a Path,
    pub(crate) plugin_folder: &'a Path,
    /// A project to open for it, when `--open` named one.
    pub(crate) project: Option<&'a str>,
}

/// Asks the running test IDE to load the plugin, and waits for its answer.
pub(crate) fn join(test_ide: &Path, guest: &Guest<'_>, timeout: Duration) -> Result<()> {
    let answer = guest.exchange.join(ANSWER_FILE);
    // There may be none
    let _ = fs::remove_file(&answer);
    let guests = test_ide.join(GUESTS);
    fs::create_dir_all(&guests).map_err(|source| Error::file(&guests, source))?;
    let text = format!(
        "{}\n{}\n{}\n",
        guest.exchange.display(),
        guest.plugin_folder.display(),
        guest.project.unwrap_or_default()
    );
    let pending = test_ide.join(format!("{}.tmp", guest.name));
    fs::write(&pending, text).map_err(|source| Error::file(&pending, source))?;
    rename_when_free(&pending, &guests.join(guest.name))?;
    let started = Instant::now();
    loop {
        let is_waiting = started.elapsed() < timeout;
        if !is_waiting {
            break;
        }
        let said = fs::read_to_string(&answer).unwrap_or_default();
        let is_loaded = said == LOADED;
        if is_loaded {
            return Ok(());
        }
        let is_refused = !said.is_empty();
        if is_refused {
            return Err(Error::Failed(format!(
                "The test IDE did not load the plugin: {said}"
            )));
        }
        thread::sleep(ANSWER_POLL);
    }
    Err(Error::Failed(format!(
        "The test IDE did not answer in {} s: it loads a plugin once the project of its first \
         plugin is open and no dialog is",
        timeout.as_secs()
    )))
}

#[cfg(windows)]
fn detached(command: &mut Command) -> std::io::Result<Child> {
    use std::os::windows::process::CommandExt as _;
    let flags = DETACHED_PROCESS | NEW_PROCESS_GROUP;
    // A job that forbids leaving it refuses the first
    command
        .creation_flags(flags | BREAKAWAY_FROM_JOB)
        .spawn()
        .or_else(|_| command.creation_flags(flags).spawn())
}

#[cfg(not(windows))]
fn detached(command: &mut Command) -> std::io::Result<Child> {
    use std::os::unix::process::CommandExt as _;
    command.process_group(0).spawn()
}

/// Starts the IDE as a process of its own, which stays when `dev` ends.
pub(crate) fn start(
    host_directory: &Path,
    test_ide: &Path,
    ide_arguments: &[String],
) -> Result<Child> {
    let launch = host_directory.join(LAUNCH_FOLDER);
    let java_file = launch.join(JAVA_FILE);
    let java = fs::read_to_string(&java_file).map_err(|source| Error::file(&java_file, source))?;
    fs::create_dir_all(test_ide).map_err(|source| Error::file(test_ide, source))?;
    let output = test_ide.join(OUTPUT_FILE);
    let failed = |source| Error::file(&output, source);
    let file = File::create(&output).map_err(failed)?;
    let errors = file.try_clone().map_err(failed)?;
    let mut command = Command::new(java.trim());
    command
        .arg(format!("@{}", launch.join(ARGUMENTS_FILE).display()))
        .args(ide_arguments)
        .stdin(Stdio::null())
        .stdout(file)
        .stderr(errors);
    detached(&mut command).map_err(failed)
}

#[cfg(test)]
mod tests;
