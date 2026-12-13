//! The generated files: written when they differ from their source, or reported in a check.

use std::fs;
use std::io::{ErrorKind, Write};
use std::path::Path;

use indexmap::IndexMap;
use rayon::prelude::*;
use tempfile::NamedTempFile;

use crate::error::{Error, FileAction, Result};

/// What a run does with the generated files.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Mode {
    /// Writes the files that differ from what their source gives.
    Write,
    /// Writes nothing and fails when a file differs.
    Check,
}

/// One of the generators.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Generator {
    /// The host's Kotlin wire names.
    Wire,
    /// The theme key typings.
    Theme,
    /// The typed manifest's extension points and enums.
    Manifest,
    /// The typed extension points.
    Extensions,
    /// The icon names.
    Icons,
    /// The host's Kotlin media signatures.
    Sniff,
    /// The typed bridge.
    Bridge,
}

impl Generator {
    /// The package script that runs the generator.
    #[must_use]
    pub const fn script(self) -> &'static str {
        match self {
            Self::Wire => "gen:wire",
            Self::Theme => "gen:theme",
            Self::Manifest => "gen:manifest",
            Self::Extensions => "gen:extensions",
            Self::Icons => "gen:icons",
            Self::Sniff => "gen:sniff",
            Self::Bridge => "gen:bridge",
        }
    }

    const fn source(self) -> &'static str {
        match self {
            Self::Wire => "the TS names",
            Self::Theme => "the theme keys",
            Self::Manifest | Self::Extensions | Self::Bridge => "the metadata model",
            Self::Icons => "the icon catalogue",
            Self::Sniff => "the media-sniff table",
        }
    }
}

/// A generated file: where it goes under the repository, and its whole text.
pub(crate) struct Output {
    pub(crate) path: &'static str,
    pub(crate) text: String,
}

/// The build a committed file was generated from, as its header names it between the two texts.
pub(crate) fn generated_build(
    root: &Path,
    file: &str,
    (before, after): (&str, &str),
) -> Option<String> {
    let text = fs::read_to_string(root.join(file)).ok()?;
    let (_, rest) = text.split_once(before)?;
    let (build, _) = rest.split_once(after)?;
    Some(build.to_owned())
}

pub(crate) fn read(path: &Path) -> Result<String> {
    fs::read_to_string(path).map_err(Error::file(FileAction::Read, path))
}

/// Replaces the file in one step, so a reader (the running IDE build, another generator) sees the
/// old text or the new one, never half of it.
pub(crate) fn write(path: &Path, text: &str) -> Result<()> {
    let folder = path.parent().unwrap_or_else(|| Path::new("."));
    fs::create_dir_all(folder).map_err(Error::file(FileAction::Create, folder))?;
    let failed = || Error::file(FileAction::Write, path);
    let mut staged = NamedTempFile::new_in(folder).map_err(failed())?;
    staged.write_all(text.as_bytes()).map_err(failed())?;
    staged
        .persist(path)
        .map_err(|persisting| failed()(persisting.error))?;
    Ok(())
}

fn is_current(path: &Path, text: &str) -> bool {
    fs::read_to_string(path).is_ok_and(|committed| committed == text)
}

fn drift(files: String, generator: Generator) -> Error {
    Error::Drift {
        files,
        source_name: generator.source(),
        script: generator.script(),
    }
}

pub(crate) fn apply(
    root: &Path,
    outputs: &[Output],
    generator: Generator,
    mode: Mode,
) -> Result<()> {
    let stale: Vec<&Output> = outputs
        .par_iter()
        .filter(|output| !is_current(&root.join(output.path), &output.text))
        .collect();
    let is_writing = mode == Mode::Write;
    if is_writing {
        return stale
            .par_iter()
            .try_for_each(|output| write(&root.join(output.path), &output.text));
    }
    if stale.is_empty() {
        return Ok(());
    }
    let paths: Vec<&str> = stale.iter().map(|output| output.path).collect();
    Err(drift(paths.join(", "), generator))
}

/// The `TypeScript` modules under a folder, by their paths with forward slashes.
fn modules(folder: &Path, prefix: &str, found: &mut Vec<String>) -> Result<()> {
    let entries = match fs::read_dir(folder) {
        Ok(entries) => entries,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(Error::file(FileAction::Read, folder)(error)),
    };
    for entry in entries {
        let entry = entry.map_err(Error::file(FileAction::Read, folder))?;
        let name = entry.file_name().to_string_lossy().into_owned();
        let path = entry.path();
        if path.is_dir() {
            modules(&path, &format!("{prefix}{name}/"), found)?;
        } else if path.extension().is_some_and(|extension| extension == "ts") {
            found.push(format!("{prefix}{name}"));
        }
    }
    Ok(())
}

/// Like [`apply`], for a folder every module of which is generated: one the source no longer gives
/// is stale too, and is removed.
pub(crate) fn apply_folder(
    root: &Path,
    folder: &str,
    files: &IndexMap<String, String>,
    generator: Generator,
    mode: Mode,
) -> Result<()> {
    let target = root.join(folder);
    let mut present = Vec::new();
    modules(&target, "", &mut present)?;
    let gone: Vec<&String> = present
        .iter()
        .filter(|path| !files.contains_key(*path))
        .collect();
    let stale: Vec<(&String, &String)> = files
        .par_iter()
        .filter(|(path, text)| !is_current(&target.join(path), text))
        .collect();
    let is_writing = mode == Mode::Write;
    if !is_writing {
        let is_same = stale.is_empty() && gone.is_empty();
        if is_same {
            return Ok(());
        }
        return Err(drift(folder.to_owned(), generator));
    }
    stale
        .par_iter()
        .try_for_each(|(path, text)| write(&target.join(path), text))?;
    for path in gone {
        let file = target.join(path);
        fs::remove_file(&file).map_err(Error::file(FileAction::Remove, &file))?;
        // A package that lost its last class leaves no empty folder; one that still has files stays
        let emptied = file
            .ancestors()
            .skip(1)
            .take_while(|parent| *parent != target);
        for parent in emptied {
            if fs::remove_dir(parent).is_err() {
                break;
            }
        }
    }
    Ok(())
}
