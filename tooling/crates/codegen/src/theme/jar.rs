//! Reads files out of the jars of an IDE (`lib` and `lib/modules`).

use std::fs::{self, File};
use std::io::{ErrorKind, Read};
use std::path::{Path, PathBuf};

use indexmap::IndexMap;
use rayon::prelude::*;
use zip::ZipArchive;

use crate::error::{Error, FileAction, Result};

const LIB_FOLDERS: [&str; 2] = ["lib", "lib/modules"];
const JAR_EXTENSION: &str = "jar";

/// A wanted entry of a jar, and what the caller took it for.
pub(crate) struct JarFile<K> {
    pub(crate) name: String,
    pub(crate) kind: K,
    pub(crate) text: String,
}

/// The jars of one folder, by name.
fn jars_in(folder: &Path) -> Result<Vec<PathBuf>> {
    let failed = || Error::file(FileAction::Read, folder);
    let entries = match fs::read_dir(folder) {
        Ok(entries) => entries,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(failed()(error)),
    };
    let mut jars = Vec::new();
    for entry in entries {
        let path = entry.map_err(failed())?.path();
        let is_jar = path.is_file() && path.extension().is_some_and(|one| one == JAR_EXTENSION);
        if is_jar {
            jars.push(path);
        }
    }
    jars.sort();
    Ok(jars)
}

fn wanted_of<K: Send>(
    path: &Path,
    classify: impl Fn(&str) -> Option<K>,
) -> Result<Vec<JarFile<K>>> {
    let file = File::open(path).map_err(Error::file(FileAction::Read, path))?;
    let failed = |source| Error::Jar {
        path: path.to_path_buf(),
        source,
    };
    let mut archive = ZipArchive::new(file).map_err(failed)?;
    let mut found = Vec::new();
    for i_entry in 0..archive.len() {
        let Some(Ok(name)) = archive.name_for_index(i_entry) else {
            continue;
        };
        let Some(kind) = classify(&name) else {
            continue;
        };
        let name = name.into_owned();
        let mut bytes = Vec::new();
        archive
            .by_index(i_entry)
            .map_err(failed)?
            .read_to_end(&mut bytes)
            .map_err(Error::file(FileAction::Read, path))?;
        let text = String::from_utf8_lossy(&bytes).into_owned();
        found.push(JarFile { name, kind, text });
    }
    Ok(found)
}

/// Every entry `classify` takes, in the order of the jars; the first jar that holds a name gives it.
pub(crate) fn read<K: Send>(
    ide_home: &Path,
    classify: impl Fn(&str) -> Option<K> + Sync,
) -> Result<Vec<JarFile<K>>> {
    let mut jars = Vec::new();
    for folder in LIB_FOLDERS {
        jars.extend(jars_in(&ide_home.join(folder))?);
    }
    let per_jar = jars
        .par_iter()
        .map(|jar| wanted_of(jar, &classify))
        .collect::<Result<Vec<_>>>()?;
    let mut found = IndexMap::new();
    for JarFile { name, kind, text } in per_jar.into_iter().flatten() {
        found.entry(name).or_insert((kind, text));
    }
    Ok(found
        .into_iter()
        .map(|(name, (kind, text))| JarFile { name, kind, text })
        .collect())
}
