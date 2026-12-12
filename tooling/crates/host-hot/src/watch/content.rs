//! What each watched file held when last seen.

use std::collections::HashMap;
use std::fs::File;
use std::hash::{DefaultHasher, Hasher};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use crate::watch::{kotlin, Tree};

/// A Kotlin file counts as edited only when its code is, not its comments or layout.
const KOTLIN_EXTENSION: &str = "kt";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Change {
    /// A file appeared or disappeared.
    Structural,
    /// A file holds other bytes.
    Edited,
}

/// A file whose size and time of writing match what was seen is trusted as unchanged only when it
/// was written this long before it was read: a coarse clock may give a later write the same time.
const SETTLED: Duration = Duration::from_secs(2);

#[derive(Debug, Default)]
pub(crate) struct Contents {
    seen: HashMap<PathBuf, Seen>,
}

/// What a file was when last read.
#[derive(Debug, Clone, Copy)]
struct Seen {
    digest: u64,
    len: u64,
    modified: Option<SystemTime>,
    read_at: SystemTime,
}

impl Seen {
    /// Whether the file's metadata says it was not written since, so its bytes need no reading.
    fn is_unchanged(&self, len: u64, modified: Option<SystemTime>) -> bool {
        let Some(modified) = modified else {
            return false;
        };
        let is_same = self.len == len && self.modified == Some(modified);
        let is_settled = modified
            .checked_add(SETTLED)
            .is_some_and(|settled| settled <= self.read_at);
        is_same && is_settled
    }
}

/// Hashes what is written to it, so a file is hashed as it is read, never held whole.
struct HashWriter(DefaultHasher);

impl Write for HashWriter {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        self.0.write(bytes);
        Ok(bytes.len())
    }

    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

fn digest(file: &Path) -> Option<u64> {
    if file
        .extension()
        .is_some_and(|extension| extension == KOTLIN_EXTENSION)
    {
        // Text that is not UTF-8 is hashed as it is
        if let Ok(text) = std::fs::read_to_string(file) {
            let mut hasher = DefaultHasher::new();
            hasher.write(kotlin::normalise(&text).as_bytes());
            return Some(hasher.finish());
        }
    }
    let mut hasher = HashWriter(DefaultHasher::new());
    io::copy(&mut File::open(file).ok()?, &mut hasher).ok()?;
    Some(hasher.0.finish())
}

/// What the file is now; the previous sighting spares reading a file that was not written.
fn observe(file: &Path, previous: Option<&Seen>) -> Option<Seen> {
    let metadata = std::fs::metadata(file).ok()?;
    let (len, modified) = (metadata.len(), metadata.modified().ok());
    if let Some(previous) = previous.filter(|seen| seen.is_unchanged(len, modified)) {
        return Some(*previous);
    }
    let read_at = SystemTime::now();
    Some(Seen {
        digest: digest(file)?,
        len,
        modified,
        read_at,
    })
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
                if let Some(found) = observe(&file, None) {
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
        let found = observe(file, self.seen.get(file))?;
        let change = match self.seen.insert(file.to_path_buf(), found) {
            None => Change::Structural,
            Some(before) if before.digest != found.digest => Change::Edited,
            Some(_) => return None,
        };
        Some((file.to_path_buf(), change))
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use crate::watch::content::*;

    const SKEW: Duration = Duration::from_secs(60);
    const LEN: u64 = 4;

    #[test]
    fn only_other_bytes_count_as_a_change() -> io::Result<()> {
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

    fn watched(folder: &Path) -> [Tree; 1] {
        [Tree {
            path: folder.to_path_buf(),
            ignored: Vec::new(),
        }]
    }

    #[test]
    fn deleting_then_creating_within_one_window_is_one_edit() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let file = folder.path().join("a.ts");
        fs::write(&file, "one")?;
        let trees = watched(folder.path());
        let mut contents = Contents::default();
        contents.scan(&trees);
        // An editor's atomic save: the old file goes, a new one takes its name
        fs::remove_file(&file)?;
        fs::write(&file, "two!")?;
        let first = contents.changes(&trees, &file);
        let second = contents.changes(&trees, &file);
        assert_eq!(first, [(file, Change::Edited)]);
        assert_eq!(second, []);
        Ok(())
    }

    #[test]
    fn a_write_of_the_same_bytes_is_no_change_even_with_a_new_time() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let file = folder.path().join("a.ts");
        fs::write(&file, "same")?;
        let trees = watched(folder.path());
        let mut contents = Contents::default();
        contents.scan(&trees);
        let later = SystemTime::now() + SKEW;
        File::options()
            .write(true)
            .open(&file)?
            .set_modified(later)?;
        assert_eq!(contents.changes(&trees, &file), []);
        Ok(())
    }

    #[test]
    fn a_settled_file_is_not_read_again_but_a_fresh_one_is() {
        let long_ago = SystemTime::now() - SKEW;
        let seen = Seen {
            digest: 0,
            len: LEN,
            modified: Some(long_ago),
            read_at: SystemTime::now(),
        };
        assert!(seen.is_unchanged(LEN, Some(long_ago)));
        assert!(!seen.is_unchanged(LEN + 1, Some(long_ago)));
        assert!(!seen.is_unchanged(LEN, None));
        let fresh = Seen {
            modified: Some(seen.read_at),
            ..seen
        };
        assert!(!fresh.is_unchanged(LEN, fresh.modified));
    }
}

#[cfg(test)]
mod kotlin_tests {
    use std::fs;
    use std::io;

    use crate::watch::content::*;

    #[test]
    fn a_comment_only_edit_of_a_kotlin_file_is_no_change_but_a_code_edit_is() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let file = folder.path().join("A.kt");
        fs::write(&file, "class A {\n  val x = 1\n}\n")?;
        let trees = [Tree {
            path: folder.path().to_path_buf(),
            ignored: Vec::new(),
        }];
        let mut contents = Contents::default();
        contents.scan(&trees);
        fs::write(
            &file,
            "// a note\nclass A {\n  /** x */ val x = 1 // one\n}\n",
        )?;
        assert_eq!(contents.changes(&trees, &file), []);
        fs::write(&file, "class A {\n  val x = 2\n}\n")?;
        assert_eq!(contents.changes(&trees, &file), [(file, Change::Edited)]);
        Ok(())
    }
}
