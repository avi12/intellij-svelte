//! Has cargo write a program anew while it runs, its name never left without a program. Windows
//! locks a running program but lets it be renamed, so the files the build writes are moved aside
//! first.

use std::ffi::OsStr;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

/// Where cargo links a program before it copies it beside.
const LINK_FOLDER: &str = "deps";
/// The file beside a program that one rebuild of it at a time holds locked.
const LOCK_EXTENSION: &str = "rebuild-lock";
/// How the extension of a file that only an earlier build needed ends.
const REPLACED_EXTENSION: &str = "replaced";
/// The file beside a program that says what it and its inputs were when it was built.
const STAMP_EXTENSION: &str = "inputs";

/// Which run of cargo the files are moved out of the way of, so each run has names of its own.
#[derive(Debug, Clone, Copy)]
enum Attempt {
    First,
    Second,
}

impl Attempt {
    const fn tag(self) -> &'static str {
        match self {
            Self::First => "first",
            Self::Second => "second",
        }
    }
}

/// The names a program has in the build folder, as the linker writes both.
fn names(program: &Path) -> Vec<PathBuf> {
    let stem = program.file_stem().and_then(OsStr::to_str);
    let parts = program.parent().zip(stem).zip(program.extension());
    let Some(((folder, stem), extension)) = parts else {
        return vec![program.to_path_buf()];
    };
    let linked = folder
        .join(LINK_FOLDER)
        .join(stem.replace('-', "_"))
        .with_extension(extension);
    [program.to_path_buf(), linked]
        .into_iter()
        .filter(|name| name.is_file())
        .collect()
}

/// Removes what earlier builds renamed, where nothing runs it anymore.
fn clear_replaced(program: &Path) {
    let folders = program
        .parent()
        .into_iter()
        .flat_map(|folder| [folder.to_path_buf(), folder.join(LINK_FOLDER)]);
    for entry in folders.flat_map(fs::read_dir).flatten().flatten() {
        let file = entry.path();
        let is_replaced = file
            .extension()
            .and_then(OsStr::to_str)
            .is_some_and(|extension| extension.ends_with(REPLACED_EXTENSION));
        if is_replaced {
            // One still running stays until a later build
            drop(fs::remove_file(file));
        }
    }
}

/// Moves what the next build writes out of the way, and returns each name with where its file
/// went. A copy takes the program's name at once, so whoever starts it while cargo runs finds the
/// last build.
fn move_aside(program: &Path, attempt: Attempt) -> io::Result<Vec<(PathBuf, PathBuf)>> {
    let tag = format!("{}-{}", std::process::id(), attempt.tag());
    let mut moved = Vec::new();
    for name in names(program) {
        let aside = name.with_extension(format!("{tag}-{REPLACED_EXTENSION}"));
        let is_program = name == program;
        let copy = name.with_extension(format!("{tag}-copy-{REPLACED_EXTENSION}"));
        if is_program {
            fs::copy(&name, &copy)?;
        }
        fs::rename(&name, &aside)?;
        if is_program {
            fs::rename(&copy, &name)?;
        }
        moved.push((name, aside));
    }
    Ok(moved)
}

/// Whether something runs `program`, which Windows then lets nothing write.
fn is_locked(program: &Path) -> bool {
    program.is_file() && fs::File::options().write(true).open(program).is_err()
}

/// Waits until no other process rebuilds `program`, and keeps them out until the file is dropped.
fn lock(program: &Path) -> io::Result<fs::File> {
    let file = fs::File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(program.with_extension(LOCK_EXTENSION))?;
    file.lock()?;
    Ok(file)
}

/// A file beside `program`, named after all of its name (`my-loop.exe.inputs`).
fn beside(program: &Path, extension: &str) -> PathBuf {
    let mut file = program.as_os_str().to_owned();
    file.push(".");
    file.push(extension);
    PathBuf::from(file)
}

/// What the built `program` and the `inputs` it was built from say together, so a program written
/// by any other build does not pass for the one built from these inputs.
fn stamp(program: &Path, inputs: u64) -> Option<String> {
    let found = fs::metadata(program).ok()?;
    let since = found.modified().ok()?.duration_since(UNIX_EPOCH).ok()?;
    Some(format!(
        "{inputs:016x} {} {}",
        found.len(),
        since.as_nanos()
    ))
}

/// Has `cargo`, which says whether it succeeded, write `program` anew. Returns whether it did; a
/// failed build gets the old names back. Two runs that rebuild one program take turns.
///
/// ```no_run
/// let program = std::path::Path::new("target/release/my-loop");
/// let is_built = handover::rebuild(program, || true)?;
/// # Ok::<(), std::io::Error>(())
/// ```
pub fn rebuild(program: &Path, cargo: impl FnMut() -> bool) -> io::Result<bool> {
    let _turn = lock(program)?;
    rebuild_in_turn(program, cargo)
}

/// As [`rebuild`], but cargo does not run when the last build of `program` was made from these
/// `inputs` (a hash of every file it is built from) and the program is still the one it wrote:
/// that is the program a build would write. Returns whether `program` is built from `inputs`. The
/// check runs in the rebuild's turn, so a run that waited for another finds its build.
///
/// ```no_run
/// let program = std::path::Path::new("target/release/my-loop");
/// let is_current = handover::rebuild_if_changed(program, 0x5eed, || true)?;
/// # Ok::<(), std::io::Error>(())
/// ```
pub fn rebuild_if_changed(
    program: &Path,
    inputs: u64,
    cargo: impl FnMut() -> bool,
) -> io::Result<bool> {
    let _turn = lock(program)?;
    let stamp_file = beside(program, STAMP_EXTENSION);
    let stamped = fs::read_to_string(&stamp_file).ok();
    let is_current = stamped.is_some() && stamped == stamp(program, inputs);
    if is_current {
        return Ok(true);
    }
    let is_built = rebuild_in_turn(program, cargo)?;
    if let Some(text) = stamp(program, inputs).filter(|_| is_built) {
        fs::write(stamp_file, text)?;
    }
    Ok(is_built)
}

/// [`rebuild`] once the turn is taken.
fn rebuild_in_turn(program: &Path, mut cargo: impl FnMut() -> bool) -> io::Result<bool> {
    clear_replaced(program);
    let moved = if cfg!(windows) {
        move_aside(program, Attempt::First)?
    } else {
        Vec::new()
    };
    let mut is_built = cargo();
    // Whoever started the copy during the build locks it, so cargo could not write over it
    let is_blocked = cfg!(windows) && !is_built && is_locked(program);
    if is_blocked {
        move_aside(program, Attempt::Second)?;
        is_built = cargo();
    }
    let is_written = is_built && program.is_file();
    if is_written {
        return Ok(true);
    }
    for (name, aside) in moved {
        if !name.exists() {
            fs::rename(&aside, &name)?;
        }
    }
    Ok(false)
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::PathBuf;

    use crate::rebuild::{rebuild, rebuild_if_changed};

    fn program() -> (tempfile::TempDir, PathBuf) {
        let folder = tempfile::tempdir().unwrap();
        let name = format!("my-loop{}", std::env::consts::EXE_SUFFIX);
        let program = folder.path().join(name);
        (folder, program)
    }

    #[test]
    fn takes_what_cargo_wrote() {
        let (_folder, program) = program();
        assert!(rebuild(&program, || fs::write(&program, "next").is_ok()).unwrap());
        assert_eq!(fs::read_to_string(&program).unwrap(), "next");
    }

    #[test]
    fn keeps_the_old_program_when_the_build_fails() {
        let (_folder, program) = program();
        fs::write(&program, "old").unwrap();
        assert!(!rebuild(&program, || false).unwrap());
        assert_eq!(fs::read_to_string(&program).unwrap(), "old");
    }

    #[test]
    fn the_program_can_be_started_while_cargo_runs() {
        let (_folder, program) = program();
        fs::write(&program, "old").unwrap();
        let mut during = None;
        rebuild(&program, || {
            during = fs::read_to_string(&program).ok();
            fs::write(&program, "next").is_ok()
        })
        .unwrap();
        assert_eq!(during.as_deref(), Some("old"));
        assert_eq!(fs::read_to_string(&program).unwrap(), "next");
    }

    #[test]
    fn builds_again_only_when_the_inputs_or_the_program_differ() {
        let (_folder, program) = program();
        let mut runs = 0;
        let mut build = |inputs: u64, text: &str| {
            rebuild_if_changed(&program, inputs, || {
                runs += 1;
                fs::write(&program, text).is_ok()
            })
            .unwrap()
        };
        assert!(build(1, "first"));
        assert!(build(1, "unused"));
        assert!(build(2, "second, longer"));
        assert_eq!(runs, 2);
        assert_eq!(fs::read_to_string(&program).unwrap(), "second, longer");

        fs::write(&program, "another build").unwrap();
        assert!(rebuild_if_changed(&program, 2, || fs::write(&program, "third").is_ok()).unwrap());
        assert_eq!(fs::read_to_string(&program).unwrap(), "third");
    }

    #[test]
    fn a_failed_build_leaves_no_stamp() {
        let (_folder, program) = program();
        fs::write(&program, "old").unwrap();
        assert!(!rebuild_if_changed(&program, 1, || false).unwrap());
        let mut runs = 0;
        rebuild_if_changed(&program, 1, || {
            runs += 1;
            false
        })
        .unwrap();
        assert_eq!(runs, 1);
    }
}
