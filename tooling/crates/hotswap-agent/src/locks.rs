//! The locks that say which JVM acts for a folder. Each is held until the process exits, when the
//! operating system gives it back, even after a crash.

use std::fs::{self, File, TryLockError};
use std::path::Path;

use crate::exchange::OWNER_LOCK;
use crate::report;

/// Takes the lock of a file in a folder for the rest of the process's life, when no one holds it.
/// A second take from this process fails too, as each take opens the file anew.
pub(crate) fn lock(folder: &Path, name: &str) -> bool {
    let opened = fs::create_dir_all(folder).and_then(|()| {
        File::options()
            .create(true)
            .truncate(false)
            .write(true)
            .open(folder.join(name))
    });
    let file = match opened {
        Ok(file) => file,
        Err(error) => {
            report(&format!("could not take the lock: {error}"));
            return false;
        }
    };
    match file.try_lock() {
        Ok(()) => {
            // Closing the file would give the lock back: it is held until the process exits
            std::mem::forget(file);
            true
        }
        Err(TryLockError::WouldBlock) => false,
        Err(TryLockError::Error(error)) => {
            report(&format!("could not take the lock: {error}"));
            false
        }
    }
}

/// Whether this process now acts for an exchange folder.
pub(crate) fn own(folder: &Path) -> bool {
    lock(folder, OWNER_LOCK)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_lock_is_taken_once() -> std::io::Result<()> {
        let folder = tempfile::tempdir()?;
        assert!(own(folder.path()));
        assert!(!own(folder.path()));
        Ok(())
    }
}
