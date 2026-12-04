//! What each watched file held when last seen.

use std::collections::HashMap;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::{Path, PathBuf};

use crate::watch::Tree;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Change {
    /// A file appeared or disappeared.
    Structural,
    /// A file holds other bytes.
    Edited,
}

#[derive(Debug, Default)]
pub(crate) struct Contents {
    seen: HashMap<PathBuf, u64>,
}

fn digest(file: &Path) -> Option<u64> {
    let bytes = std::fs::read(file).ok()?;
    let mut hasher = DefaultHasher::new();
    bytes.hash(&mut hasher);
    Some(hasher.finish())
}

/// The files under a folder that the tree counts.
fn files_of(tree: &Tree, folder: &Path, found: &mut Vec<PathBuf>) {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if !tree.holds(&path) {
            continue;
        }
        if entry.file_type().is_ok_and(|kind| kind.is_dir()) {
            files_of(tree, &path, found);
            continue;
        }
        found.push(path);
    }
}

impl Contents {
    /// Remembers what the trees hold now.
    pub(crate) fn scan(&mut self, trees: &[Tree]) {
        for tree in trees {
            let mut files = Vec::new();
            if tree.path.is_file() {
                files.push(tree.path.clone());
            } else {
                files_of(tree, &tree.path, &mut files);
            }
            for file in files {
                if let Some(found) = digest(&file) {
                    self.seen.insert(file, found);
                }
            }
        }
    }

    /// The files an event on `path` really changed: itself, or what a new, renamed or removed
    /// folder holds or held.
    pub(crate) fn changes(&mut self, trees: &[Tree], path: &Path) -> Vec<(PathBuf, Change)> {
        let Some(tree) = trees.iter().find(|tree| tree.holds(path)) else {
            return Vec::new();
        };
        if path.is_dir() {
            let mut files = Vec::new();
            files_of(tree, path, &mut files);
            // Windows reports a folder whenever a file in it is written: only new files are its
            files.retain(|file| !self.seen.contains_key(file));
            return files
                .into_iter()
                .filter_map(|file| self.file_change(&file))
                .collect();
        }
        if path.is_file() {
            return self.file_change(path).into_iter().collect();
        }
        let gone: Vec<PathBuf> = self
            .seen
            .keys()
            .filter(|file| file.starts_with(path))
            .cloned()
            .collect();
        for file in &gone {
            self.seen.remove(file);
        }
        gone.into_iter()
            .map(|file| (file, Change::Structural))
            .collect()
    }

    fn file_change(&mut self, file: &Path) -> Option<(PathBuf, Change)> {
        // A file held by its writer reads on a later event
        let found = digest(file)?;
        let change = match self.seen.insert(file.to_path_buf(), found) {
            None => Change::Structural,
            Some(before) if before != found => Change::Edited,
            Some(_) => return None,
        };
        Some((file.to_path_buf(), change))
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use crate::watch::content::*;

    #[test]
    fn only_other_bytes_count_as_a_change() -> std::io::Result<()> {
        let folder = tempfile::tempdir()?;
        let file = folder.path().join("a.ts");
        fs::write(&file, "one")?;
        let trees = [Tree {
            path: folder.path().to_path_buf(),
            ignored: vec!["node_modules".to_owned()],
        }];
        let mut contents = Contents::default();
        contents.scan(&trees);
        fs::write(&file, "one")?;
        assert_eq!(contents.changes(&trees, &file), []);
        assert_eq!(contents.changes(&trees, folder.path()), []);
        fs::write(&file, "two")?;
        let edited = contents.changes(&trees, &file);
        assert_eq!(edited, [(file.clone(), Change::Edited)]);
        let ignored = folder.path().join("node_modules/b.js");
        fs::create_dir_all(folder.path().join("node_modules"))?;
        fs::write(&ignored, "x")?;
        assert_eq!(contents.changes(&trees, &ignored), []);
        fs::remove_file(&file)?;
        let removed = contents.changes(&trees, &file);
        assert_eq!(removed, [(file, Change::Structural)]);
        Ok(())
    }
}
