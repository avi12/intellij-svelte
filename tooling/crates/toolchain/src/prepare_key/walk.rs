//! The files under a folder.

use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use crate::error::{Error, Result};

/// A file that goes into a hash: the name it is hashed under, with `/` between folders, and where
/// it is.
pub(super) struct WalkedFile {
    pub(super) relative: String,
    pub(super) absolute: PathBuf,
}

/// What stops the walk or a read, naming the path.
pub(super) fn unreadable(path: &Path, error: &std::io::Error) -> Error {
    Error::Build(format!("cannot read {}: {error}", path.display()))
}

/// Every file under a folder, sorted as JavaScript sorts text, or nothing when the folder holds
/// more than `max_files`: a tree too big to read cheaply is one the caller cannot vouch for. A
/// symbolic link is not followed and counts as a file. A missing folder holds none.
pub(super) fn walk_files(
    folder: &Path,
    ignored: &[&str],
    max_files: usize,
) -> Result<Option<Vec<WalkedFile>>> {
    let mut found = Vec::new();
    let mut pending = vec![String::new()];
    while let Some(current) = pending.pop() {
        let directory = folder.join(&current);
        let entries = match fs::read_dir(&directory) {
            Ok(entries) => entries,
            Err(error) if current.is_empty() && error.kind() == ErrorKind::NotFound => break,
            Err(error) => return Err(unreadable(&directory, &error)),
        };
        for entry in entries {
            let entry = entry.map_err(|error| unreadable(&directory, &error))?;
            let name = entry.file_name().to_string_lossy().into_owned();
            if ignored.contains(&name.as_str()) {
                continue;
            }

            let kind = entry
                .file_type()
                .map_err(|error| unreadable(&entry.path(), &error))?;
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
                return Ok(None);
            }
        }
    }

    found.sort_by(|first, second| {
        first
            .relative
            .encode_utf16()
            .cmp(second.relative.encode_utf16())
    });
    Ok(Some(found))
}
