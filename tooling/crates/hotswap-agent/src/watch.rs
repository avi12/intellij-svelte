//! The threads that watch exchange folders. Each folder is watched by one thread of its own, which
//! alone keeps that folder's memory of what runs; swaps themselves take turns (`jvm::Jvm::swap`).

use std::collections::HashSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::thread;
use std::time::{Instant, SystemTime};

use crate::classes::{self, Running};
use crate::exchange::{
    installed_jar, millis, modified, plugin_folder_of, ALIVE_FILE, ANSWER_FILE, FAILED_FILE,
    GUESTS, HELD_PREFIX, IDE_LOCK, INTERVAL, NEXT_FILE,
};
use crate::jvm::Jvm;
use crate::locks::{lock, own};
use crate::report;
use crate::swap::{running_after, Swapped};
use crate::wake::{Wake, HEARTBEAT};

fn spawn(name: &str, work: impl FnOnce() + Send + 'static) -> io::Result<()> {
    thread::Builder::new()
        .name(name.to_owned())
        .spawn(work)
        .map(drop)
}

/// Starts watching every exchange folder, one thread each. Only the JVM holding a folder's owner
/// lock acts for it: launching the IDE while it runs starts a second JVM that only hands its
/// arguments over, and an IDE reopened while the closed one still exits waits for the lock, then
/// watches without installing.
pub(crate) fn start(
    folders: Vec<PathBuf>,
    test_ide: Option<PathBuf>,
    jvm: Arc<Jvm>,
) -> io::Result<()> {
    let mut is_owner_of_any = false;
    for folder in folders {
        let is_owner = own(&folder);
        is_owner_of_any |= is_owner;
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
    }
    let Some(test_ide) = test_ide.filter(|_| is_owner_of_any) else {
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
    let wake = Wake::new(guests);
    loop {
        if let Err(error) = welcome_new(guests, jvm, &mut watched) {
            report(&error.to_string());
            return;
        }
        wake.sleep();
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
    /// When the folder was last told an agent is here.
    alive_at: Option<Instant>,
}

fn watch(folder: &Path, jvm: &Jvm) {
    let mut memory = Memory::default();
    if let Err(error) = fs::create_dir_all(folder) {
        report(&error.to_string());
    }
    let wake = Wake::new(folder);
    loop {
        if let Err(error) = look(folder, jvm, &mut memory) {
            report(&error.to_string());
        }
        wake.sleep();
    }
}

/// Tells `dev` an agent is here, at most once per [`HEARTBEAT`]: a look caused by an edit writes
/// nothing.
fn touch_alive(folder: &Path, memory: &mut Memory) -> io::Result<()> {
    let is_fresh = memory
        .alive_at
        .is_some_and(|written| written.elapsed() < HEARTBEAT.saturating_sub(INTERVAL));
    if is_fresh {
        return Ok(());
    }
    fs::create_dir_all(folder)?;
    fs::write(
        folder.join(ALIVE_FILE),
        millis(SystemTime::now()).to_string(),
    )?;
    memory.alive_at = Some(Instant::now());
    Ok(())
}

fn look(folder: &Path, jvm: &Jvm, memory: &mut Memory) -> io::Result<()> {
    touch_alive(folder, memory)?;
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
        Ok(Swapped { said, held }) => std::iter::once(format!("ok {said}"))
            .chain(
                held.iter()
                    .map(|(name, why)| format!("{HELD_PREFIX}{name} {why}")),
            )
            .collect::<Vec<_>>()
            .join(
                "
",
            ),
        Err(failure) => format!("failed {failure}"),
    };
    let held = swapped.as_ref().ok().map(|swapped| &swapped.held);
    memory.running = Some(running_after(running, &built, held));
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

    #[test]
    fn a_look_that_finds_nothing_new_writes_nothing() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let mut memory = Memory::default();
        touch_alive(folder.path(), &mut memory)?;
        let alive = folder.path().join(ALIVE_FILE);
        let first = (modified(&alive), fs::read_to_string(&alive)?);
        for _ in 0..LOOKS {
            touch_alive(folder.path(), &mut memory)?;
        }
        assert_eq!((modified(&alive), fs::read_to_string(&alive)?), first);
        Ok(())
    }

    /// How many looks follow the first one.
    const LOOKS: usize = 50;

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
