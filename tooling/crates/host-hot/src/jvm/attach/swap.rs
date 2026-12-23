//! Hands rebuilt classes to a running hot-swap agent (`tooling/crates/hotswap-agent`), which replaces them in
//! the loaded plugin: nothing unloads, so settings pages, tool windows and their state stay.

use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};
use std::thread;
use std::time::{Duration, Instant, SystemTime};

use hotswap_agent::exchange::{
    ANSWER_FILE, FAILED_FILE, HELD_PREFIX, INSTALLED_FILE, NEXT_FILE, PENDING_FILE,
};

use crate::error::{Error, Result};
use crate::host::failure::{Failure, Reason};
use crate::host::live_apply::rename_when_free;
use crate::jvm::attach::exchange::{replace, Exchange};
use crate::jvm::attach::ide::{is_agent_alive, is_lock_held};
use crate::jvm::classes::fields::PlatformOverride;
use crate::jvm::classes::{hold, jar};

/// The methods classes gained that the platform calls, one line each.
const OVERRIDES_FILE: &str = "platform-overrides.txt";
const WAKE_FILE: &str = "wake.txt";
/// One plugin at a time may hand the agent a jar: the folder serves every plugin of the IDE.
const LOCK_FILE: &str = "swap.lock";
/// What each plugin of the IDE runs after its last swap, by the name of its installed jar. The
/// agent keeps one such memory for the plugin it was told of last, and `next.jar` is the last
/// plugin's.
const RUNNING_FOLDER: &str = "running";
const AGENT_LOAD: Duration = Duration::from_millis(1500);
const ANSWER_TIMEOUT: Duration = Duration::from_secs(15);
const ANSWER_POLL: Duration = Duration::from_millis(250);
/// A stamp, an outcome and what was said.
const ANSWER_PARTS: usize = 3;
/// A class every host has, whose folder is the package of the host's classes.
const HOST_SERVICE: &str = "/process/HostService.class";

#[derive(Debug)]
pub(crate) enum Swapped {
    /// No agent runs, or the plugin is not loaded yet.
    Refused,
    /// The IDE could not take the classes; it keeps the ones it runs.
    Failed(Failure),
    /// What the agent did, if there was anything to hand it, and the classes that wait.
    Yes {
        said: Option<String>,
        held: BTreeMap<String, String>,
        /// The classes whose shape changed, each with the name it now has.
        renewed: BTreeMap<String, String>,
    },
}

/// The memory of what the plugin whose jar is `installed` runs.
fn memory(exchange: &Path, installed: &Path) -> Option<PathBuf> {
    Some(exchange.join(RUNNING_FOLDER).join(installed.file_name()?))
}

/// Whether `installed` is the jar the agent was told of last.
fn is_named_installed(exchange: &Path, installed: &Path) -> bool {
    let named = std::fs::read_to_string(exchange.join(INSTALLED_FILE));
    named.is_ok_and(|found| found.trim() == installed.to_string_lossy())
}

/// The jar the running JVM's classes come from, by the agent's own rule: at its start it installs
/// a newer handed jar over the one the IDE loads, and every later one it swaps in. Another plugin
/// of the IDE may have been handed a jar since, so what this one ran is kept apart.
fn running_jar(exchange: &Path, installed: &Path, ide_started: Option<SystemTime>) -> PathBuf {
    let time = |file: &Path| std::fs::metadata(file).and_then(|found| found.modified());
    let loaded = time(installed);
    // What was swapped before the IDE started is gone: the IDE loaded the installed jar again
    let newer = |file: PathBuf| {
        let (Ok(handed), Ok(loaded)) = (time(&file), &loaded) else {
            return None;
        };
        let is_after_load = handed > *loaded;
        let is_since_start = ide_started.is_none_or(|start| handed >= start);
        (is_after_load && is_since_start).then_some(file)
    };
    let next = is_named_installed(exchange, installed).then(|| exchange.join(NEXT_FILE));
    memory(exchange, installed)
        .and_then(newer)
        .or_else(|| next.and_then(newer))
        .unwrap_or_else(|| installed.to_path_buf())
}

/// Keeps what `installed`'s plugin runs now.
fn remember(exchange: &Path, installed: &Path, bytes: &[u8]) -> Result<()> {
    let Some(file) = memory(exchange, installed) else {
        return Ok(());
    };
    if let Some(folder) = file.parent() {
        std::fs::create_dir_all(folder).map_err(|source| Error::file(folder, source))?;
    }
    std::fs::write(&file, bytes).map_err(|source| Error::file(&file, source))
}

/// Takes the folder for one swap; the next plugin waits for it.
fn exclusive(exchange: &Path) -> Result<std::fs::File> {
    std::fs::create_dir_all(exchange).map_err(|source| Error::file(exchange, source))?;
    let path = exchange.join(LOCK_FILE);
    let file = std::fs::File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(&path)
        .map_err(|source| Error::file(&path, source))?;
    file.lock().map_err(|source| Error::file(&path, source))?;
    Ok(file)
}

/// Whether none of the `running` host's packages is the `built` one's: an older framework's host in
/// the IDE. Its classes cannot take the new ones' place, and both would start the plugin.
fn is_moved(running: &jar::Entries, built: &jar::Entries) -> bool {
    let packages = |entries: &'_ jar::Entries| -> Vec<String> {
        let folders = entries
            .keys()
            .filter_map(|name| name.strip_suffix(HOST_SERVICE));
        folders.map(str::to_owned).collect()
    };
    let before = packages(running);
    let after = packages(built);
    let is_shared = after.iter().any(|package| before.contains(package));
    !before.is_empty() && !after.is_empty() && !is_shared
}

/// Tells the agent which jar the IDE loads, unless it knows.
fn target(exchange: &Path, installed: &Path) -> Result<()> {
    let file = exchange.join(INSTALLED_FILE);
    let wanted = installed.to_string_lossy();
    if std::fs::read_to_string(&file).is_ok_and(|found| found.trim() == wanted) {
        return Ok(());
    }
    // The agent reads the loaded classes from this jar once; a jar handed over before it did
    // would count as seen
    forget_handed(exchange);
    name_installed(exchange, installed)?;
    thread::sleep(AGENT_LOAD);
    Ok(())
}

pub(crate) fn name_installed(exchange: &Path, installed: &Path) -> Result<()> {
    let file = exchange.join(INSTALLED_FILE);
    std::fs::write(&file, installed.to_string_lossy().as_bytes())
        .map_err(|source| Error::file(&file, source))
}

pub(super) fn hand(exchange: &Path, bytes: &[u8]) -> Result<()> {
    let pending = exchange.join(PENDING_FILE);
    std::fs::write(&pending, bytes).map_err(|source| Error::file(&pending, source))?;
    rename_when_free(&pending, &exchange.join(NEXT_FILE))
}

/// What the agent said it did, and the classes it held: the JVM refused them, or they use one it
/// refused. Those still run as they did, by internal name, each with why.
#[derive(Debug, Default, PartialEq, Eq)]
struct Taken {
    said: String,
    held: BTreeMap<String, String>,
}

/// Reads an answer: `<stamp> ok <what it did>`, then a line per held class, or `<stamp> failed <why>`.
fn parse_answer(text: &str) -> Option<std::result::Result<Taken, String>> {
    let mut lines = text.lines();
    let mut words = lines.next()?.splitn(ANSWER_PARTS, ' ').skip(1);
    let outcome = words.next()?;
    let said = words.next().unwrap_or_default().to_owned();
    let is_swapped = outcome == "ok";
    if !is_swapped {
        return Some(Err(said));
    }
    let held = lines
        .filter_map(|line| line.strip_prefix(HELD_PREFIX))
        .map(|line| {
            let (name, why) = line.split_once(' ').unwrap_or((line, ""));
            (name.to_owned(), why.to_owned())
        })
        .collect();
    Some(Ok(Taken { said, held }))
}

/// What the agent answered, once it has.
fn answer(exchange: &Path, timeout: Duration) -> Option<std::result::Result<Taken, String>> {
    let file = exchange.join(ANSWER_FILE);
    let started = Instant::now();
    loop {
        let is_waiting = started.elapsed() < timeout;
        if !is_waiting {
            return None;
        }
        thread::sleep(ANSWER_POLL);
        let text = std::fs::read_to_string(&file).unwrap_or_default();
        if let Some(parsed) = parse_answer(&text) {
            return Some(parsed);
        }
    }
}

/// The handed classes with those the agent held as they run, so the next build hands them again.
fn as_running(
    handed: &jar::Entries,
    running: &jar::Entries,
    held: &BTreeMap<String, String>,
) -> jar::Entries {
    let mut entries = handed.clone();
    for name in held.keys() {
        let entry = format!("{name}.class");
        match running.get(&entry) {
            Some(bytes) => entries.insert(entry, bytes.clone()),
            None => entries.remove(&entry),
        };
    }
    entries
}

/// Why no live agent answers for an IDE that was started with one; nothing for no IDE at all.
fn missing_agent(exchange: &Path) -> Swapped {
    let said = std::fs::read_to_string(exchange.join(FAILED_FILE)).ok();
    let detail = said.or_else(|| {
        is_lock_held(exchange).then(|| "it holds its lock but stopped watching".to_owned())
    });
    detail.map_or(Swapped::Refused, |detail| {
        Swapped::Failed(Failure::new(Reason::AgentUnavailable, detail))
    })
}

/// Swaps into the JVM that loaded `installed` everything of the `built` jar it can take. An agent
/// that fails the whole swap on classes it cannot define (a supertype of a module the plugin's
/// loader lacks) is answered by holding exactly those and handing the rest again.
pub(crate) fn swap(
    exchange: &Exchange,
    installed: &Path,
    built: &Path,
    is_hot_fields: bool,
    ide_started: Option<SystemTime>,
) -> Result<Swapped> {
    let mut handing = Handing {
        is_hot_fields,
        ide_started,
        refused: BTreeSet::new(),
    };
    let first = swap_refusing(exchange, installed, built, &handing)?;
    let Swapped::Failed(failure) = &first else {
        return Ok(first);
    };
    let refused = failure.refused_at_define();
    if refused.is_empty() {
        return Ok(first);
    }
    handing.refused = refused;
    swap_refusing(exchange, installed, built, &handing)
}

/// What one hand-over of the built jar is told besides the jars.
struct Handing {
    is_hot_fields: bool,
    ide_started: Option<SystemTime>,
    /// Classes the JVM refused to define in an earlier hand-over: held with their users.
    refused: BTreeSet<String>,
}

fn swap_refusing(
    folders: &Exchange,
    installed: &Path,
    built: &Path,
    handing: &Handing,
) -> Result<Swapped> {
    let Handing {
        is_hot_fields,
        ide_started,
        refused,
    } = handing;
    let (is_hot_fields, ide_started) = (*is_hot_fields, *ide_started);
    let exchange = folders.agent.as_path();
    if !is_agent_alive(exchange) {
        return Ok(missing_agent(exchange));
    }
    let installed =
        std::path::absolute(installed).map_err(|source| Error::file(installed, source))?;
    let _exclusive = exclusive(exchange)?;
    target(exchange, &installed)?;
    let baseline = running_jar(exchange, &installed, ide_started);
    let previous = std::fs::read(&baseline).map_err(|source| Error::file(&baseline, source))?;
    let built_entries = jar::read(built)?;
    let running = jar::read(&baseline)?;
    if is_moved(&running, &built_entries) {
        return Ok(Swapped::Failed(Failure::new(
            Reason::HostMoved,
            "a newer intellij-svelte gives each plugin its own",
        )));
    }
    let split = hold::split_refusing(&running, &built_entries, is_hot_fields, refused);
    let notes = split.notes;
    let held = split.held;
    let renewed = split.renewed;
    let platform = split.platform;
    let wake = split.wake;
    let is_all_held = split.swapped == 0 && !held.is_empty();
    if is_all_held {
        return Ok(Swapped::Yes {
            said: None,
            held,
            renewed: BTreeMap::new(),
        });
    }
    // A class that waits or has a new name makes the merged jar differ from the built one
    let is_as_built = split.merged == built_entries;
    let handed = if is_as_built {
        std::fs::read(built).map_err(|source| Error::file(built, source))?
    } else {
        jar::pack(&split.merged, built)?
    };
    // There may be none yet
    let _ = std::fs::remove_file(exchange.join(ANSWER_FILE));
    // Before the classes, so that what the runtime reads finds them when they arrive
    write_platform_overrides(&folders.host, &platform)?;
    hand(exchange, &handed)?;
    let said = answer(exchange, ANSWER_TIMEOUT);
    let is_refused = matches!(said, Some(Err(_)));
    if is_refused {
        // The agent takes a failed jar for what runs; handing back what does corrects it
        hand(exchange, &previous)?;
    }
    if let Some(Ok(taken)) = &said {
        if taken.held.is_empty() {
            remember(exchange, &installed, &handed)?;
        } else {
            let handed_entries = if is_as_built {
                &built_entries
            } else {
                &split.merged
            };
            let runs = as_running(handed_entries, &running, &taken.held);
            remember(exchange, &installed, &jar::pack(&runs, built)?)?;
        }
        for note in notes {
            println!("Note: {note}");
        }
        // After the classes: the runtime runs the new code on the objects that live
        write_wake(&folders.host, &wake)?;
        folders.tell_host()?;
    }
    Ok(outcome(said, held, renewed))
}

/// Tells the running host which methods the platform calls that classes gained
/// (`host/src/hot/.../HotOverrides.kt`).
fn write_platform_overrides(exchange: &Path, platform: &[PlatformOverride]) -> Result<()> {
    let text = platform
        .iter()
        .map(PlatformOverride::line)
        .collect::<Vec<_>>()
        .join(
            "
",
        );
    let file = exchange.join(OVERRIDES_FILE);
    std::fs::write(&file, text).map_err(|source| Error::file(&file, source))
}

/// Tells the running host which classes have objects to bring up to date
/// (`host/src/hot/.../HotInstances.kt`). The host reads the file whenever it changes, so it
/// arrives whole.
fn write_wake(exchange: &Path, wake: &[String]) -> Result<()> {
    replace(&exchange.join(WAKE_FILE), wake.join("\n").as_bytes())
}

/// What the agent's answer, or its silence, means.
fn outcome(
    said: Option<std::result::Result<Taken, String>>,
    mut held: BTreeMap<String, String>,
    mut renewed: BTreeMap<String, String>,
) -> Swapped {
    match said {
        Some(Ok(Taken {
            said,
            held: refused,
        })) => {
            for (name, why) in refused {
                let dotted = name.replace('/', ".");
                // A new name the JVM did not take is not one a contribution can load
                renewed.retain(|_, to| *to != dotted);
                held.insert(dotted, format!("{why}; tried again at the next build"));
            }
            Swapped::Yes {
                said: Some(said),
                held,
                renewed,
            }
        }
        Some(Err(why)) => Failure::of_agent(&why).map_or(Swapped::Refused, Swapped::Failed),
        None => Swapped::Failed(Failure::new(
            Reason::AgentSilent,
            format!("no answer in {} s", ANSWER_TIMEOUT.as_secs()),
        )),
    }
}

/// Why the classes did not all arrive, if they did not.
pub(crate) fn shortfall(swapped: &Swapped) -> Option<Failure> {
    match swapped {
        Swapped::Yes { held, .. } => {
            (!held.is_empty()).then(|| Failure::new(Reason::ClassesHeld, held_lines(held)))
        }
        Swapped::Refused => Some(Failure::new(
            Reason::AgentUnavailable,
            "no running agent took the classes",
        )),
        Swapped::Failed(failure) => Some(failure.clone()),
    }
}

/// Forgets the handed jar: the agent would otherwise install an older, partial one over a whole
/// build installed after the IDE closed.
pub(crate) fn forget_handed(exchange: &Path) {
    // There may be none
    let _ = std::fs::remove_file(exchange.join(NEXT_FILE));
}

/// As `forget_handed`, for a plugin installed while its IDE may run others: what the agent was
/// handed for another plugin stays, and this plugin's memory goes with its old jar.
pub(crate) fn forget_handed_of(exchange: &Path, installed: &Path) {
    let installed = std::path::absolute(installed).unwrap_or_else(|_| installed.to_path_buf());
    if let Some(file) = memory(exchange, &installed) {
        // There may be none
        let _ = std::fs::remove_file(file);
    }
    let is_other = std::fs::read_to_string(exchange.join(INSTALLED_FILE))
        .is_ok_and(|named| !named.trim().is_empty() && named.trim() != installed.to_string_lossy());
    if !is_other {
        forget_handed(exchange);
    }
}

/// The lines that say which classes wait and why.
pub(crate) fn held_lines(held: &BTreeMap<String, String>) -> String {
    held.iter()
        .map(|(class, why)| format!("  {class}: {why}"))
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
mod tests {
    use crate::jvm::attach::swap::is_moved;
    use crate::jvm::classes::jar::Entries;

    #[test]
    fn a_host_whose_package_changed_is_not_swapped_in() {
        let jar = |packages: &[&str]| -> Entries {
            packages
                .iter()
                .map(|package| (format!("{package}/process/HostService.class"), Vec::new()))
                .collect()
        };
        let shared = jar(&["com/host"]);
        let own = jar(&["com/host/p_todo"]);
        assert!(is_moved(&shared, &own));
        assert!(!is_moved(&own, &own));
        assert!(!is_moved(&jar(&["com/host", "com/host/p_todo"]), &own));
        assert!(!is_moved(&jar(&[]), &own));
    }

    use std::fs::{self, TryLockError};

    use crate::jvm::attach::swap::*;

    #[test]
    fn the_running_classes_come_from_a_handed_jar_only_when_it_is_newer() -> std::io::Result<()> {
        const TICK: Duration = Duration::from_millis(30);
        let folder = tempfile::tempdir()?;
        let installed = folder.path().join("plugin.jar");
        let next = folder.path().join(NEXT_FILE);
        fs::write(&installed, "installed")?;
        name_installed(folder.path(), &installed).unwrap();
        assert_eq!(running_jar(folder.path(), &installed, None), installed);
        thread::sleep(TICK);
        fs::write(&next, "handed")?;
        assert_eq!(running_jar(folder.path(), &installed, None), next);
        thread::sleep(TICK);
        fs::write(&installed, "installed after the IDE closed")?;
        assert_eq!(running_jar(folder.path(), &installed, None), installed);
        Ok(())
    }

    #[test]
    fn an_agent_that_did_not_start_is_a_typed_failure() -> std::io::Result<()> {
        let folder = tempfile::tempdir()?;
        fs::write(
            folder.path().join(FAILED_FILE),
            "java.lang.NoSuchMethodError",
        )?;
        let failed = Failure::new(Reason::AgentUnavailable, "java.lang.NoSuchMethodError");
        assert!(matches!(missing_agent(folder.path()), Swapped::Failed(found) if found == failed));
        Ok(())
    }

    #[test]
    fn a_silent_agent_is_waited_for_and_then_a_typed_failure() -> std::io::Result<()> {
        let folder = tempfile::tempdir()?;
        let said = answer(folder.path(), ANSWER_POLL);
        assert!(said.is_none());
        let found = shortfall(&outcome(said, BTreeMap::new(), BTreeMap::new()));
        assert_eq!(
            found.map(|failure| failure.reason),
            Some(Reason::AgentSilent)
        );
        Ok(())
    }

    #[test]
    fn no_agent_at_all_leaves_the_classes_pending() {
        let found = shortfall(&Swapped::Refused);
        assert_eq!(
            found.map(|failure| failure.reason),
            Some(Reason::AgentUnavailable)
        );
    }

    #[test]
    fn what_one_plugin_runs_survives_another_plugins_install_and_swaps() -> std::io::Result<()> {
        const TICK: Duration = Duration::from_millis(30);
        let folder = tempfile::tempdir()?;
        let exchange = folder.path();
        let first = exchange.join("first-0.1.jar");
        let second = exchange.join("second-0.1.jar");
        fs::write(&first, "installed")?;
        fs::write(&second, "installed")?;
        name_installed(exchange, &first).unwrap();
        thread::sleep(TICK);
        remember(exchange, &first, b"swapped").unwrap();
        hand(exchange, b"swapped").unwrap();
        // The other plugin is installed while the IDE runs, and swapped
        forget_handed_of(exchange, &second);
        assert!(exchange.join(NEXT_FILE).exists());
        name_installed(exchange, &second).unwrap();
        forget_handed(exchange);
        assert_eq!(running_jar(exchange, &second, None), second);
        assert_eq!(
            running_jar(exchange, &first, None),
            memory(exchange, &first).unwrap()
        );
        // Its own install makes the jar it was handed older code
        thread::sleep(TICK);
        fs::write(&first, "installed anew")?;
        forget_handed_of(exchange, &first);
        assert_eq!(running_jar(exchange, &first, None), first);
        Ok(())
    }

    #[test]
    fn two_swaps_into_one_folder_take_turns() -> std::io::Result<()> {
        let folder = tempfile::tempdir()?;
        let held = exclusive(folder.path()).unwrap();
        let second = fs::File::options()
            .write(true)
            .open(folder.path().join(LOCK_FILE))?;
        assert!(matches!(second.try_lock(), Err(TryLockError::WouldBlock)));
        drop(held);
        assert!(second.try_lock().is_ok());
        Ok(())
    }

    #[test]
    fn with_no_agent_nothing_is_handed() {
        let folder = tempfile::tempdir().unwrap();
        let jar = folder.path().join("plugin.jar");
        let exchange = Exchange {
            agent: folder.path().to_path_buf(),
            host: folder.path().to_path_buf(),
        };
        assert!(matches!(
            swap(&exchange, &jar, &jar, true, None),
            Ok(Swapped::Refused)
        ));
    }
}

#[cfg(test)]
mod restart_tests {
    use std::fs;
    use std::thread;
    use std::time::{Duration, SystemTime};

    use super::*;

    const TICK: Duration = Duration::from_millis(30);

    #[test]
    fn what_was_swapped_before_the_ide_started_is_not_what_it_runs() -> std::io::Result<()> {
        let folder = tempfile::tempdir()?;
        let installed = folder.path().join("plugin.jar");
        fs::write(&installed, "installed")?;
        name_installed(folder.path(), &installed).unwrap();
        thread::sleep(TICK);
        let memory = memory(folder.path(), &installed).unwrap();
        fs::create_dir_all(memory.parent().unwrap())?;
        fs::write(&memory, "swapped")?;
        assert_eq!(running_jar(folder.path(), &installed, None), memory);
        // The IDE started after that swap, and loaded the installed jar again
        thread::sleep(TICK);
        let restarted = SystemTime::now();
        assert_eq!(
            running_jar(folder.path(), &installed, Some(restarted)),
            installed
        );
        Ok(())
    }
}

#[cfg(test)]
mod answer_tests {
    use std::collections::BTreeMap;

    use crate::jvm::attach::swap::{as_running, outcome, parse_answer, Swapped, Taken};
    use crate::jvm::classes::jar::Entries;

    #[test]
    fn an_answer_names_the_classes_the_agent_held() {
        let text =
            "12 ok redefined=1 added=0 held=1\nheld a/B needs a class that is not there: x/Y\n";
        let held = BTreeMap::from([(
            "a/B".to_owned(),
            "needs a class that is not there: x/Y".to_owned(),
        )]);
        assert_eq!(
            parse_answer(text),
            Some(Ok(Taken {
                said: "redefined=1 added=0 held=1".to_owned(),
                held
            }))
        );
        assert_eq!(
            parse_answer("12 failed pluginNotLoaded x"),
            Some(Err("pluginNotLoaded x".to_owned()))
        );
        assert_eq!(parse_answer(""), None);
    }

    #[test]
    fn a_class_the_agent_held_waits_and_runs_as_before_so_the_next_build_tries_it_again() {
        let taken = Taken {
            said: "redefined=1 added=0 held=1".to_owned(),
            held: BTreeMap::from([(
                "a/B".to_owned(),
                "the JVM refused it: VerifyError".to_owned(),
            )]),
        };
        let renewed = BTreeMap::from([("a.Old".to_owned(), "a.B".to_owned())]);
        let Swapped::Yes { held, renewed, .. } = outcome(Some(Ok(taken)), BTreeMap::new(), renewed)
        else {
            panic!("a partial swap is a swap");
        };
        assert!(held["a.B"].starts_with("the JVM refused it: VerifyError"));
        assert!(renewed.is_empty());

        let handed = Entries::from([
            ("a/A.class".to_owned(), b"2".to_vec()),
            ("a/B.class".to_owned(), b"2".to_vec()),
            ("a/N.class".to_owned(), b"1".to_vec()),
        ]);
        let running = Entries::from([
            ("a/A.class".to_owned(), b"1".to_vec()),
            ("a/B.class".to_owned(), b"1".to_vec()),
        ]);
        let held = BTreeMap::from([
            ("a/B".to_owned(), String::new()),
            ("a/N".to_owned(), String::new()),
        ]);
        let runs = as_running(&handed, &running, &held);
        assert_eq!(runs["a/A.class"], b"2");
        assert_eq!(runs["a/B.class"], b"1");
        assert!(!runs.contains_key("a/N.class"));
    }
}
