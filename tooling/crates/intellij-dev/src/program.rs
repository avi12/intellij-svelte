//! A program of the run, started from a copy, so cargo can write a new build over the binary. The
//! end of its input is what asks it to end.

use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, ExitStatus, Stdio};
use std::sync::atomic::{AtomicU32, Ordering};

use crate::error::{Error, Result};

/// Where the copies go, beside the folder of the binary.
const COPIES_FOLDER: &str = "dev-run";

static COPY_COUNT: AtomicU32 = AtomicU32::new(0);

pub(crate) fn copies_folder(binary: &Path) -> PathBuf {
    binary.with_file_name("..").join(COPIES_FOLDER)
}

fn copy_of(binary: &Path) -> Result<PathBuf> {
    let folder = copies_folder(binary);
    fs::create_dir_all(&folder).map_err(|source| Error::file(&folder, source))?;
    let count = COPY_COUNT.fetch_add(1, Ordering::Relaxed);
    let name = binary.file_name().unwrap_or_else(|| OsStr::new("program"));
    let id = std::process::id();
    let copy = folder.join(format!("{id}-{count}-{}", name.to_string_lossy()));
    fs::copy(binary, &copy).map_err(|source| Error::file(binary, source))?;
    Ok(copy)
}

/// A run that was killed leaves its copy behind; one another run still executes cannot be deleted,
/// and stays.
pub(crate) fn remove_leftovers(binary: &Path) {
    let entries = fs::read_dir(copies_folder(binary));
    for entry in entries.into_iter().flatten().flatten() {
        // Still running
        drop(fs::remove_file(entry.path()));
    }
}

/// Where a program's input comes from.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Input {
    /// A pipe this process holds the other end of: closing it asks the program to end.
    Piped,
    /// This process's own input, which the program then reads in its place: a successor of a
    /// successor is ended by whoever ended the first.
    Inherited,
}

#[derive(Debug)]
pub(crate) struct Running {
    child: Child,
    copy: PathBuf,
}

impl Running {
    /// Starts a copy of `binary`, its output on this process's own.
    pub(crate) fn start(binary: &Path, arguments: &[&OsStr], input: Input) -> Result<Self> {
        let spawn = || -> Result<Self> {
            let copy = copy_of(binary)?;
            let child = Command::new(&copy)
                .args(arguments)
                .stdin(match input {
                    Input::Piped => Stdio::piped(),
                    Input::Inherited => Stdio::inherit(),
                })
                .spawn()
                .map_err(|source| Error::file(&copy, source))?;
            Ok(Self { child, copy })
        };
        // Another run that starts now may take the new copy for a leftover and remove it
        spawn().or_else(|error| {
            if error.is_missing_file() {
                spawn()
            } else {
                Err(error)
            }
        })
    }

    /// The program's process id.
    pub(crate) fn id(&self) -> u32 {
        self.child.id()
    }

    /// Asks the program to end.
    pub(crate) fn release_input(&mut self) {
        drop(self.child.stdin.take());
    }

    /// How the program ended, if it has.
    pub(crate) fn ended(&mut self) -> Result<Option<ExitStatus>> {
        let status = self
            .child
            .try_wait()
            .map_err(|source| Error::file(&self.copy, source))?;
        if status.is_some() {
            self.remove_copy();
        }
        Ok(status)
    }

    /// Asks the program to end and waits until it has.
    pub(crate) fn stop(&mut self) -> Result<ExitStatus> {
        self.release_input();
        let status = self
            .child
            .wait()
            .map_err(|source| Error::file(&self.copy, source))?;
        self.remove_copy();
        Ok(status)
    }

    fn remove_copy(&self) {
        // Left behind, the next run removes it
        drop(fs::remove_file(&self.copy));
    }
}
