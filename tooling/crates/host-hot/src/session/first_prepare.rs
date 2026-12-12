//! The first preparation of a run. It loads the project's own code, so a mistake there, such as an
//! import that does not resolve, must not end `dev`: it waits for the next save and tries again.

use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver};
use std::time::Duration;

use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use tool_folders::TOOL_FOLDERS;

use crate::error::{Error, Result};

/// How long the files must be quiet before the next attempt.
const QUIET: Duration = Duration::from_millis(200);
/// The folders of a build's output, besides the tools' own: a change in one is not a save.
const OUTPUT_FOLDERS: [&str; 2] = ["dist", "build"];
const LOCKFILE: &str = "bun.lock";

/// The saves under a folder, watched from before the first attempt so none is missed.
pub(super) struct Saves {
    events: Receiver<()>,
    _watcher: RecommendedWatcher,
}

impl Saves {
    /// Watches the workspace the project at `root` is in, where a shared package it imports lives.
    pub(super) fn watch(root: &Path) -> Result<Self> {
        let workspace = root
            .ancestors()
            .find(|folder| folder.join(LOCKFILE).is_file())
            .unwrap_or(root)
            .to_path_buf();
        let (sender, events) = mpsc::channel();
        let base = workspace.clone();
        let mut watcher = notify::recommended_watcher(move |event: notify::Result<Event>| {
            let Ok(event) = event else {
                return;
            };
            let is_save =
                !event.kind.is_access() && event.paths.iter().any(|path| is_source(&base, path));
            if is_save {
                // The receiver goes away only once nothing waits for a save
                let _ = sender.send(());
            }
        })?;
        watcher.watch(&workspace, RecursiveMode::Recursive)?;
        Ok(Self {
            events,
            _watcher: watcher,
        })
    }

    fn next(&self) -> Result<()> {
        self.events
            .recv()
            .map_err(|_| Error::Failed("the file watcher ended".to_owned()))?;
        while self.events.recv_timeout(QUIET).is_ok() {}
        Ok(())
    }
}

/// The project folder the command line names, or else the one `dev` runs in.
pub(super) fn project_root(forwarded: &[OsString]) -> Result<PathBuf> {
    let named = forwarded
        .iter()
        .skip_while(|argument| *argument != "--root")
        .nth(1);
    let root = named.map_or_else(|| PathBuf::from("."), PathBuf::from);
    std::path::absolute(&root).map_err(|error| Error::file(&root, error))
}

/// Attempts until one succeeds, waiting for a save after each that does not.
pub(super) fn until_ready<T>(
    saves: &Saves,
    mut attempt: impl FnMut() -> Result<Option<T>>,
) -> Result<T> {
    loop {
        if let Some(ready) = attempt()? {
            return Ok(ready);
        }
        eprintln!("`dev` is still running: fix the error above, and the next save tries again");
        saves.next()?;
    }
}

fn is_source(workspace: &Path, path: &Path) -> bool {
    let inside = path.strip_prefix(workspace).unwrap_or(path);
    !inside.components().any(|part| {
        TOOL_FOLDERS
            .iter()
            .chain(&OUTPUT_FOLDERS)
            .any(|folder| part.as_os_str() == *folder)
    })
}

#[cfg(test)]
mod tests {
    use std::ffi::OsString;
    use std::path::Path;

    use crate::session::first_prepare::{is_source, project_root, until_ready, Saves};

    #[test]
    fn a_failed_attempt_is_made_again_at_the_next_save() {
        let project = tempfile::tempdir().unwrap();
        let saves = Saves::watch(project.path()).unwrap();
        let mut attempts = 0;
        let ready = until_ready(&saves, || {
            attempts += 1;
            let is_first = attempts == 1;
            if is_first {
                std::fs::write(project.path().join("entry.ts"), "fixed").unwrap();
                return Ok(None);
            }
            Ok(Some(attempts))
        });
        assert_eq!(ready.unwrap(), 2);
    }

    #[test]
    fn what_tools_write_is_not_a_save() {
        let workspace = Path::new("/w");
        assert!(is_source(workspace, Path::new("/w/shared/a.ts")));
        assert!(!is_source(
            workspace,
            Path::new("/w/p/.intellij-svelte/a.ts")
        ));
        assert!(!is_source(workspace, Path::new("/w/node_modules/a/b.js")));
    }

    #[test]
    fn the_root_is_the_one_the_command_line_names() {
        let forwarded = ["--sandbox", "--root", "plugin"].map(OsString::from);
        assert!(project_root(&forwarded).unwrap().ends_with("plugin"));
    }
}
