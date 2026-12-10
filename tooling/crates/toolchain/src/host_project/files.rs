//! The file system as the steps of the host project use it: every failure names its path.

use std::fs;
use std::io;
use std::path::Path;
use std::sync::atomic::{AtomicU32, Ordering};

use crate::error::{Error, Result};

/// The error of a file operation, naming the path it was about.
pub(super) fn naming<T>(path: &Path, result: io::Result<T>) -> Result<T> {
    result.map_err(|error| Error::Build(format!("{}: {error}", path.display())))
}

/// The entries of a folder.
pub(super) fn entries(folder: &Path) -> Result<Vec<fs::DirEntry>> {
    naming(folder, fs::read_dir(folder).and_then(Iterator::collect))
}

/// Makes a file beside `destination` with `fill`, then gives it that name in one step, so that no
/// reader finds half a file.
fn publish(destination: &Path, fill: impl FnOnce(&Path) -> io::Result<()>) -> io::Result<()> {
    static COUNT: AtomicU32 = AtomicU32::new(0);
    let count = COUNT.fetch_add(1, Ordering::Relaxed);
    let staged = destination.with_file_name(format!(".staged-{}-{count}", std::process::id()));
    let published = fill(&staged).and_then(|()| fs::rename(&staged, destination));
    if published.is_err() {
        // It may never have been made
        drop(fs::remove_file(&staged));
    }
    published
}

/// Writes a file, creating the folders above it.
pub(super) fn write(file: &Path, content: impl AsRef<[u8]>) -> Result<()> {
    create_parent(file)?;
    let content = content.as_ref();
    if publish(file, |staged| fs::write(staged, content)).is_ok() {
        return Ok(());
    }
    // Windows renames nothing over a file that a program holds open, but may let it be written
    naming(file, fs::write(file, content))
}

/// Creates the folders above a file.
pub(super) fn create_parent(file: &Path) -> Result<()> {
    let Some(parent) = file.parent() else {
        return Ok(());
    };
    naming(parent, fs::create_dir_all(parent))
}

/// Copies a file over whatever is there: the old one is never written into, so a program that
/// still reads it keeps its content.
pub(super) fn replace(source: &Path, destination: &Path) -> Result<()> {
    if publish(destination, |staged| fs::copy(source, staged).map(drop)).is_ok() {
        return Ok(());
    }
    // A read-only file takes no rename over it on Windows, but can be removed
    match fs::remove_file(destination) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => naming(destination, Err(error))?,
        _ => {}
    }
    naming(source, fs::copy(source, destination)).map(drop)
}
