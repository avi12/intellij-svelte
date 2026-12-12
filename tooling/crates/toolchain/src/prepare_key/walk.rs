//! The files under a folder.

use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

/// A file that goes into a hash: the name it is hashed under, with `/` between folders, and where
/// it is.
pub(super) struct WalkedFile {
    pub(super) relative: String,
    pub(super) absolute: PathBuf,
}

/// Every file under a folder, sorted as JavaScript sorts text, or nothing when the caller cannot
/// vouch for the tree: it holds more than `max_files`, or something in it is locked. What is
/// missing, or removed during the walk, is not there. A symbolic link is not followed and counts as
/// a file.
pub(super) fn walk_files(
    folder: &Path,
    ignored: &[&str],
    max_files: usize,
) -> Option<Vec<WalkedFile>> {
    let mut found = Vec::new();
    let mut pending = vec![String::new()];
    while let Some(current) = pending.pop() {
        let entries = match fs::read_dir(folder.join(&current)) {
            Ok(entries) => entries,
            Err(error) if error.kind() == ErrorKind::NotFound => continue,
            Err(_) => return None,
        };
        for entry in entries {
            let entry = entry.ok()?;
            let name = entry.file_name().to_string_lossy().into_owned();
            if ignored.contains(&name.as_str()) {
                continue;
            }

            let kind = match entry.file_type() {
                Ok(kind) => kind,
                Err(error) if error.kind() == ErrorKind::NotFound => continue,
                Err(_) => return None,
            };
            let relative = if current.is_empty() {
                name
            } else {
                format!("{current}/{name}")
            };
            if kind.is_dir() {
                pending.push(relative);
                continue;
            }

            found.push(WalkedFile {
                relative,
                absolute: entry.path(),
            });
            let is_over_limit = found.len() > max_files;
            if is_over_limit {
                return None;
            }
        }
    }

    found.sort_by(|first, second| {
        first
            .relative
            .encode_utf16()
            .cmp(second.relative.encode_utf16())
    });
    Some(found)
}
