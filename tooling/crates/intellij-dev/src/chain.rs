//! How a run that replaces itself again and again stays one process behind the first.
//!
//! The first process (the anchor) owns the pipes of whoever started the run, so it must stay. A
//! successor started by the anchor waits on nothing: when it is replaced in turn it starts the next
//! one with the same input pipe, writes the pid of the next into the chain folder, and exits with
//! [`HANDED_OVER`]. The anchor then waits on that pid instead, so the run is the anchor and the
//! latest program, however often it was rebuilt.

use std::fs;
use std::path::{Path, PathBuf};

use sysinfo::{Pid, ProcessesToUpdate, System};

use crate::error::{Error, Result};

/// The exit code of a program that handed the run to the next one and is gone.
pub(crate) const HANDED_OVER: u8 = 75;
/// Beside the copies of the programs; their cleanup leaves a folder alone.
const CHAIN_FOLDER: &str = "chain";
const CURRENT_SUFFIX: &str = "current";
const CODE_SUFFIX: &str = "code";

/// The record of one run, named by the pid of its anchor.
#[derive(Debug, Clone)]
pub(crate) struct Chain {
    current: PathBuf,
}

impl Chain {
    /// The record of the run whose anchor is `anchor`, beside `copies`.
    pub(crate) fn new(copies: &Path, anchor: u32) -> Self {
        Self {
            current: copies
                .join(CHAIN_FOLDER)
                .join(format!("{anchor}.{CURRENT_SUFFIX}")),
        }
    }

    /// Names the program that now holds the run, whole or not at all.
    pub(crate) fn set_current(&self, pid: u32) -> Result<()> {
        if let Some(folder) = self.current.parent() {
            fs::create_dir_all(folder).map_err(|source| Error::file(folder, source))?;
        }
        let pending = self.current.with_extension("tmp");
        fs::write(&pending, pid.to_string()).map_err(|source| Error::file(&pending, source))?;
        fs::rename(&pending, &self.current).map_err(|source| Error::file(&self.current, source))
    }

    /// The program that holds the run, as last named.
    pub(crate) fn current(&self) -> Option<u32> {
        fs::read_to_string(&self.current).ok()?.trim().parse().ok()
    }

    /// Records how the latest program ended, for the first one to end the same way.
    pub(crate) fn set_code(&self, code: u8) -> Result<()> {
        let file = self.current.with_extension(CODE_SUFFIX);
        fs::write(&file, code.to_string()).map_err(|source| Error::file(&file, source))
    }

    /// How the latest program ended, if it said.
    pub(crate) fn code(&self) -> Option<u8> {
        fs::read_to_string(self.current.with_extension(CODE_SUFFIX))
            .ok()?
            .trim()
            .parse()
            .ok()
    }

    /// Forgets the run, once it ended.
    pub(crate) fn clear(&self) {
        drop(fs::remove_file(&self.current));
        drop(fs::remove_file(self.current.with_extension(CODE_SUFFIX)));
    }
}

/// Whether the process `pid` runs.
pub(crate) fn is_alive(pid: u32) -> bool {
    // Where processes cannot be listed, the program is taken to run: the run never ends early
    let Ok(mut system) = System::new() else {
        return true;
    };
    let target = [Pid::from_u32(pid)];
    system.refresh_processes(ProcessesToUpdate::Some(&target), false) == 1
}

#[cfg(test)]
mod tests {
    use super::*;

    const ANCHOR: u32 = 7;
    const FIRST: u32 = 41;
    const SECOND: u32 = 42;
    const CODE: u8 = 4;

    #[test]
    fn the_latest_program_is_named_whole_and_forgotten_at_the_end() {
        let folder = tempfile::tempdir().unwrap();
        let chain = Chain::new(folder.path(), ANCHOR);
        assert_eq!(chain.current(), None);
        chain.set_current(FIRST).unwrap();
        chain.set_current(SECOND).unwrap();
        assert_eq!(chain.current(), Some(SECOND));
        chain.set_code(CODE).unwrap();
        assert_eq!(chain.code(), Some(CODE));
        chain.clear();
        assert_eq!(chain.current(), None);
    }

    #[test]
    fn this_process_is_alive_and_an_unused_pid_is_not() {
        assert!(is_alive(std::process::id()));
        assert!(!is_alive(u32::MAX - 1));
    }
}
