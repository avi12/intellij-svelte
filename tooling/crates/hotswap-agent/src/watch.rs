//! The threads that watch exchange folders. Each folder is watched by one thread of its own, which
//! alone keeps that folder's memory of what runs; swaps themselves take turns (`jvm::Jvm::swap`).

use std::collections::HashSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::thread;
use std::time::SystemTime;

use crate::classes::{self, Running};
use crate::exchange::{
    installed_jar, millis, modified, plugin_folder_of, ALIVE_FILE, ANSWER_FILE, FAILED_FILE,
    GUESTS, IDE_LOCK, INTERVAL, NEXT_FILE,
};
use crate::jvm::Jvm;
use crate::locks::{lock, own};
use crate::report;
use crate::swap::running_after;

fn spawn(name: &str, work: impl FnOnce() + Send + 'static) -> io::Result<()> {
    thread::Builder::new()
        .name(name.to_owned())
        .spawn(work)
        .map(drop)
}

/// Starts watching a folder. Only the JVM holding its owner lock acts: launching the IDE while it
/// runs starts a second JVM that only hands its arguments over, and an IDE reopened while the
/// closed one still exits waits for the lock, then watches without installing.
pub(crate) fn start(folder: PathBuf, test_ide: Option<PathBuf>, jvm: Arc<Jvm>) -> io::Result<()> {
    let is_owner = own(&folder);
    if is_owner {
        match fs::remove_file(folder.join(FAILED_FILE)) {
            Err(error) if error.kind() != io::ErrorKind::NotFound => return Err(error),
            _ => {}
        }
        install(&folder);
    }
    let watched = Arc::clone(&jvm);
    spawn("intellij-svelte-hotswap", move || {
        if !is_owner {
            await_ownership(&folder);
        }
        watch(&folder, &watched);
    })?;
    let Some(test_ide) = test_ide.filter(|_| is_owner) else {
        return Ok(());
    };
    host(&test_ide, jvm)
}

/// In the test IDE: holds its lock while the IDE runs, and watches the exchange folder of every
/// plugin that joins later (`jvm/attach/test_ide.rs`).
fn host(test_ide: &Path, jvm: Arc<Jvm>) -> io::Result<()> {
    if !lock(test_ide, IDE_LOCK) {
        return Ok(());
    }
    let guests = test_ide.join(GUESTS);
    fs::create_dir_all(&guests)?;
    // Left by the IDE that ran before: its plugins are not loaded in this one
    for left in fs::read_dir(&guests)? {
        fs::remove_file(left?.path())?;
    }
    spawn("intellij-svelte-hotswap-guests", move || {
        welcome(&guests, &jvm);
    })
}

fn welcome(guests: &Path, jvm: &Arc<Jvm>) {
    let mut watched = HashSet::new();
    loop {
        if let Err(error) = welcome_new(guests, jvm, &mut watched) {
            report(&error.to_string());
            return;
        }
        thread::sleep(INTERVAL);
    }
}

fn welcome_new(guests: &Path, jvm: &Arc<Jvm>, watched: &mut HashSet<PathBuf>) -> io::Result<()> {
    for file in fs::read_dir(guests)? {
        let text = fs::read_to_string(file?.path())?;
        let Some(exchange) = text.lines().next().map(PathBuf::from) else {
            continue;
        };
        let is_taken = watched.contains(&exchange) || !own(&exchange);
        if is_taken {
            continue;
        }
        watched.insert(exchange.clone());
        let guest = Arc::clone(jvm);
        spawn("intellij-svelte-hotswap-guest", move || {
            watch(&exchange, &guest);
        })?;
    }
    Ok(())
}

fn await_ownership(folder: &Path) {
    while !own(folder) {
        thread::sleep(INTERVAL);
    }
}

/// Before the IDE loads the plugin: the classes swapped in earlier become the ones it starts with.
pub(crate) fn install(folder: &Path) {
    let next = folder.join(NEXT_FILE);
    let Some(installed) = installed_jar(folder) else {
        return;
    };
    let is_newer = modified(&next)
        .zip(modified(&installed))
        .is_some_and(|(next, installed)| next > installed);
    if !is_newer {
        return;
    }
    let copied = fs::copy(&next, &installed).and_then(|_| {
        // As a fresh write: the jar is now newer than the one it came from
        fs::File::options()
            .write(true)
            .open(&installed)?
            .set_modified(SystemTime::now())
    });
    if let Err(error) = copied {
        report(&format!("could not install: {error}"));
    }
}

/// What one folder's watcher remembers between looks.
#[derive(Default)]
struct Memory {
    running: Option<Running>,
    seen: Option<SystemTime>,
}

fn watch(folder: &Path, jvm: &Jvm) {
    let mut memory = Memory::default();
    loop {
        if let Err(error) = look(folder, jvm, &mut memory) {
            report(&error.to_string());
        }
        thread::sleep(INTERVAL);
    }
}

fn look(folder: &Path, jvm: &Jvm, memory: &mut Memory) -> io::Result<()> {
    fs::create_dir_all(folder)?;
    fs::write(
        folder.join(ALIVE_FILE),
        millis(SystemTime::now()).to_string(),
    )?;
    let next = folder.join(NEXT_FILE);
    let Some(running) = memory.running.take() else {
        if let Some(installed) = installed_jar(folder) {
            memory.running = Some(classes::running(&installed)?);
            memory.seen = modified(&next);
        }
        return Ok(());
    };
    let stamp = modified(&next).filter(|stamp| memory.seen != Some(*stamp));
    let Some(stamp) = stamp else {
        memory.running = Some(running);
        return Ok(());
    };
    memory.seen = Some(stamp);
    let built = match classes::read(&next) {
        Ok(built) => built,
        Err(error) => {
            memory.running = Some(running);
            return Err(error);
        }
    };
    let installed = installed_jar(folder);
    let plugin_folder = installed.as_deref().and_then(plugin_folder_of);
    let swapped = jvm.swap(plugin_folder, &running, &built);
    let answer = match &swapped {
        Ok(said) => format!("ok {said}"),
        Err(failure) => format!("failed {failure}"),
    };
    memory.running = Some(running_after(running, &built, swapped.is_ok()));
    fs::write(
        folder.join(ANSWER_FILE),
        format!("{} {answer}", millis(stamp)),
    )
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use super::*;
    use crate::exchange::INSTALLED_FILE;

    /// How much newer the handed jar is.
    const AHEAD: Duration = Duration::from_secs(5);

    #[test]
    fn a_newer_handed_jar_is_installed_before_the_ide_loads_the_plugin() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let installed = folder.path().join("plugin.jar");
        fs::write(&installed, "old")?;
        fs::write(
            folder.path().join(INSTALLED_FILE),
            installed.to_string_lossy().as_bytes(),
        )?;
        let next = folder.path().join(NEXT_FILE);
        fs::write(&next, "new")?;
        let later = SystemTime::now() + AHEAD;
        fs::File::options()
            .write(true)
            .open(&next)?
            .set_modified(later)?;
        install(folder.path());
        assert_eq!(fs::read_to_string(&installed)?, "new");
        Ok(())
    }
}
