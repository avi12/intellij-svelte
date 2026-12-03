//! A jar as its entries.

use std::collections::BTreeMap;
use std::io::{Cursor, Read as _, Write as _};
use std::path::Path;

use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

use crate::error::{Error, Result};

const CLASS_SUFFIX: &str = ".class";

/// A jar's entries by name.
pub(crate) type Entries = BTreeMap<String, Vec<u8>>;

/// The class an entry holds, as `java/lang/String`.
pub(crate) fn class_name(entry: &str) -> Option<&str> {
    entry.strip_suffix(CLASS_SUFFIX)
}

pub(crate) fn read(file: &Path) -> Result<Entries> {
    let failed = |source| Error::Jar {
        path: file.to_path_buf(),
        source,
    };
    let bytes = std::fs::read(file).map_err(|source| Error::file(file, source))?;
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(failed)?;
    let mut entries = Entries::new();
    for i_entry in 0..archive.len() {
        let mut entry = archive.by_index(i_entry).map_err(failed)?;
        if entry.is_dir() {
            continue;
        }
        let mut content = Vec::new();
        entry
            .read_to_end(&mut content)
            .map_err(|source| Error::file(file, source))?;
        let name = entry.name().map_err(failed)?.into_owned();
        entries.insert(name, content);
    }
    Ok(entries)
}

/// The bytes of a jar holding `entries`; `file` is only named in an error.
pub(crate) fn pack(entries: &Entries, file: &Path) -> Result<Vec<u8>> {
    let failed = |source| Error::Jar {
        path: file.to_path_buf(),
        source,
    };
    let mut writer = ZipWriter::new(Cursor::new(Vec::new()));
    for (name, content) in entries {
        writer
            .start_file(name.as_str(), SimpleFileOptions::default())
            .map_err(failed)?;
        writer
            .write_all(content)
            .map_err(|source| Error::file(file, source))?;
    }
    Ok(writer.finish().map_err(failed)?.into_inner())
}
