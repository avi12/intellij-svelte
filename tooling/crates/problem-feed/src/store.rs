//! One feed file: whole lines appended under a lock, so that several processes write safely, and
//! a rotation once it reaches its cap that carries what still stands into the new file.

use std::fs::{self, File, OpenOptions};
use std::io::{self, Write as _};
use std::path::{Path, PathBuf};

use crate::schema::Problem;
use crate::state::unresolved;

/// The file beside a feed whose lock every writer takes.
fn lock_file(feed: &Path) -> PathBuf {
    let mut name = feed.as_os_str().to_owned();
    name.push(".lock");
    PathBuf::from(name)
}

/// The file a rotation moves a full feed to, replacing the one before.
pub(crate) fn rotated_file(feed: &Path) -> PathBuf {
    feed.with_extension("1.jsonl")
}

/// Runs `work` while this process alone writes `feed`. The lock goes with the file's handle.
pub(crate) fn locked<T>(feed: &Path, work: impl FnOnce() -> io::Result<T>) -> io::Result<T> {
    if let Some(folder) = feed.parent() {
        fs::create_dir_all(folder)?;
    }
    let lock = OpenOptions::new()
        .create(true)
        .truncate(false)
        .write(true)
        .open(lock_file(feed))?;
    lock.lock()?;
    work()
}

/// What `feed` holds; none when it does not exist yet.
pub(crate) fn read(feed: &Path) -> io::Result<String> {
    match fs::read(feed) {
        Ok(bytes) => Ok(String::from_utf8_lossy(&bytes).into_owned()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(String::new()),
        Err(error) => Err(error),
    }
}

fn lines(problems: &[Problem]) -> io::Result<String> {
    let mut text = String::new();
    for problem in problems {
        text.push_str(&serde_json::to_string(problem)?);
        text.push('\n');
    }
    Ok(text)
}

/// Appends `problems` in one write, rotating first when that would pass `cap` bytes. Call it
/// within [`locked`].
pub(crate) fn append(feed: &Path, problems: &[Problem], cap: u64) -> io::Result<()> {
    if problems.is_empty() {
        return Ok(());
    }
    let text = lines(problems)?;
    let size = fs::metadata(feed).map_or(0, |metadata| metadata.len());
    let added = u64::try_from(text.len()).unwrap_or(u64::MAX);
    let is_full = size > 0 && size.saturating_add(added) > cap;
    if is_full {
        rotate(feed)?;
    }
    let mut file = OpenOptions::new().create(true).append(true).open(feed)?;
    file.write_all(text.as_bytes())
}

/// Moves a full feed aside and starts the new one with what still stands, so its last lines keep
/// saying what is wrong now.
fn rotate(feed: &Path) -> io::Result<()> {
    let standing = unresolved(&read(feed)?);
    fs::rename(feed, rotated_file(feed))?;
    let mut file = File::create(feed)?;
    file.write_all(lines(&standing)?.as_bytes())
}
