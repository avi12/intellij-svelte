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

/// Watches the trees that exist; the paths of every event that is not an access arrive on the
/// receiver, which [`content::Contents`] then filters.
pub(crate) fn watch(trees: &[Tree]) -> Result<(RecommendedWatcher, Receiver<PathBuf>)> {
    let (sender, events) = mpsc::channel();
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
            // The receiver is gone only while the loop ends
            let _ = sender.send(path);
        }
    })?;
    for tree in trees {
        add(&mut watcher, tree)?;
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
