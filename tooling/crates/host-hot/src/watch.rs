//! The watched trees. An event counts only when a file's content differs from what was last seen,
//! so reads, attribute changes and rewrites of the same bytes never start a build.

use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver};

use notify::event::EventKind;
use notify::{RecommendedWatcher, RecursiveMode, Watcher};

use crate::error::Result;

pub(crate) mod content;
pub(crate) mod debounce;
pub(crate) mod kotlin;

/// One watched folder, or one file watched through its folder.
#[derive(Debug, Clone)]
pub(crate) struct Tree {
    pub(crate) path: PathBuf,
    /// Directory names under the folder whose files do not count.
    pub(crate) ignored: Vec<String>,
}

impl Tree {
    /// Whether a changed file is this tree's.
    pub(crate) fn holds(&self, file: &Path) -> bool {
        file.strip_prefix(&self.path).is_ok_and(|relative| {
            !relative.components().any(|part| {
                self.ignored
                    .iter()
                    .any(|name| part.as_os_str() == name.as_str())
            })
        })
    }
}

/// Folders watched only to wake the loop when one of the named files changes in them, such as what
/// the app and the IDE write, so that nothing needs to look at them on a timer.
pub(crate) struct Wake {
    pub(crate) folders: Vec<PathBuf>,
    pub(crate) names: Vec<&'static str>,
}

impl Wake {
    fn wants(&self, path: &Path) -> bool {
        let is_in_folder = path
            .parent()
            .is_some_and(|parent| self.folders.iter().any(|folder| folder == parent));
        is_in_folder
            && path
                .file_name()
                .is_some_and(|name| self.names.iter().any(|wanted| name == *wanted))
    }
}

/// Watches the trees that exist; the paths of every event that is not an access arrive on the
/// receiver, which [`content::Contents`] then filters. A path the wake names arrives too, and no
/// tree holds it.
pub(crate) fn watch(trees: &[Tree], wake: Wake) -> Result<(RecommendedWatcher, Receiver<PathBuf>)> {
    let (sender, events) = mpsc::channel();
    let folders = wake.folders.clone();
    let mut watcher = notify::recommended_watcher(move |event: notify::Result<notify::Event>| {
        let event = match event {
            Ok(event) => event,
            Err(error) => {
                eprintln!("host-hot: watcher: {error}");
                return;
            }
        };
        if matches!(event.kind, EventKind::Access(_)) {
            return;
        }
        for path in event.paths {
            let is_tree_event =
                !wake.folders.iter().any(|folder| path.starts_with(folder)) || wake.wants(&path);
            if !is_tree_event {
                continue;
            }
            // The receiver is gone only while the loop ends
            let _ = sender.send(path);
        }
    })?;
    for tree in trees {
        add(&mut watcher, tree)?;
    }
    for folder in folders.iter().filter(|folder| folder.is_dir()) {
        watcher.watch(folder, RecursiveMode::NonRecursive)?;
    }
    Ok((watcher, events))
}

/// Watches one more tree, if it exists.
pub(crate) fn add(watcher: &mut RecommendedWatcher, tree: &Tree) -> Result<()> {
    if tree.path.is_dir() {
        watcher.watch(&tree.path, RecursiveMode::Recursive)?;
    } else if let Some(folder) = tree.path.parent().filter(|_| tree.path.is_file()) {
        watcher.watch(folder, RecursiveMode::NonRecursive)?;
    }
    Ok(())
}
