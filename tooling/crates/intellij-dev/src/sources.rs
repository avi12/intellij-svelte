//! The crates of a linked framework: watching them, building a package of them, and telling whether
//! what this program is built from differs.

use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash as _, Hasher as _};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::mpsc::Sender;

use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher as _};

use crate::error::{Error, Result};
use crate::session::Event;

/// The crates of the programs `dev` runs.
const CRATES: &str = "tooling/crates";
/// Where cargo builds, in the workspace.
const TARGET: &str = "target";
/// This program's own crates: its folder, and the one it links.
const OWN_CRATES: [&str; 2] = [env!("CARGO_PKG_NAME"), "handover"];
const WORKSPACE_FILES: [&str; 2] = ["Cargo.toml", "Cargo.lock"];

/// Sends [`Event::Edited`] for every change under the crates, until the watcher is dropped.
pub(crate) fn watch(workspace: &Path, sender: Sender<Event>) -> Result<RecommendedWatcher> {
    let crates = workspace.join(CRATES);
    let failed = |source| Error::Watch {
        path: crates.clone(),
        source,
    };
    let mut watcher = notify::recommended_watcher(move |seen: notify::Result<notify::Event>| {
        let is_edit = seen.map_or(true, |event| !matches!(event.kind, EventKind::Access(_)));
        if is_edit {
            // Nobody listens once the run ends
            let _ = sender.send(Event::Edited);
        }
    })
    .map_err(failed)?;
    watcher
        .watch(&crates, RecursiveMode::Recursive)
        .map_err(failed)?;
    Ok(watcher)
}

/// Where [`cargo_build`] puts the program of a package.
pub(crate) fn built_program(workspace: &Path, package: &str) -> PathBuf {
    let name = format!("{package}{}", std::env::consts::EXE_SUFFIX);
    workspace.join(TARGET).join("release").join(name)
}

/// Builds a package into the workspace's own `target`; returns whether cargo succeeded.
pub(crate) fn cargo_build(workspace: &Path, package: &str) -> bool {
    let status = Command::new("cargo")
        .args(["build", "--release", "--package", package, "--target-dir"])
        .arg(workspace.join(TARGET))
        .current_dir(workspace)
        // Its output is a report, never a message to whatever reads this process
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .status();
    match status {
        Ok(status) => status.success(),
        Err(error) => {
            eprintln!("cargo did not start: {error}");
            false
        }
    }
}

fn files_under(folder: &Path) -> Vec<PathBuf> {
    let entries = fs::read_dir(folder).into_iter().flatten().flatten();
    entries
        .map(|entry| entry.path())
        .flat_map(|path| {
            if path.is_dir() {
                files_under(&path)
            } else {
                vec![path]
            }
        })
        .collect()
}

/// One hash of every file this program is built from, so a touched file is no edit.
pub(crate) fn own_inputs(workspace: &Path) -> u64 {
    let crates = workspace.join(CRATES);
    let mut files: Vec<PathBuf> = OWN_CRATES
        .iter()
        .flat_map(|name| files_under(&crates.join(name)))
        .chain(WORKSPACE_FILES.map(|name| workspace.join(name)))
        .collect();
    files.sort();
    let mut hasher = DefaultHasher::new();
    for file in files {
        file.hash(&mut hasher);
        // A file that is gone, or being written, reads as nothing
        fs::read(&file).ok().hash(&mut hasher);
    }
    hasher.finish()
}
