//! Lays generated files out the way the repository's formatter writes them, so a check compares
//! like with like.

use std::fs;
use std::path::Path;
use std::process::{Command, Stdio};

use indexmap::IndexMap;
use rayon::prelude::*;

use crate::error::{Error, FileAction, Result};
use crate::output;

const FORMATTER: &str = "node_modules/oxfmt/bin/oxfmt";
const CONFIG: &str = ".oxfmtrc.json";

/// The files, by their paths, after `oxfmt` has laid them out in a scratch folder.
pub(crate) fn formatted(
    root: &Path,
    files: IndexMap<String, String>,
) -> Result<IndexMap<String, String>> {
    let scratch = tempfile::tempdir().map_err(|source| Error::Formatter(source.to_string()))?;
    let folder = scratch.path();
    files.par_iter().try_for_each(|(path, text)| {
        let file = folder.join(path);
        let parent = file.parent().unwrap_or(folder);
        fs::create_dir_all(parent).map_err(Error::file(FileAction::Create, parent))?;
        fs::write(&file, text).map_err(Error::file(FileAction::Write, &file))
    })?;
    let status = Command::new("node")
        .current_dir(root)
        .args([FORMATTER, "--config", CONFIG])
        .arg(folder)
        .stdout(Stdio::null())
        .status()
        .map_err(|source| Error::Formatter(source.to_string()))?;
    if !status.success() {
        return Err(Error::Formatter(format!("oxfmt exited with {status}")));
    }
    files
        .into_par_iter()
        .map(|(path, _)| {
            let text = output::read(&folder.join(&path))?;
            Ok((path, text))
        })
        .collect::<Result<Vec<_>>>()
        .map(IndexMap::from_iter)
}
