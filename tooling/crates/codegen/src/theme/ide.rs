//! The keys of an IDE, read from its jars once and then kept in the cache.

#[cfg(test)]
mod tests;

use std::fs;
use std::io::ErrorKind;
use std::path::Path;

use crate::error::{Error, FileAction, Result};
use crate::theme::cache::Cache;
use crate::theme::jar;
use crate::theme::keys::{self, ThemeKeys};

const BUILD_FILE: &str = "build.txt";
const UI_METADATA: &str = "themes/metadata/IntelliJPlatform.themeMetadata.json";
const SCHEMES: &str = "DefaultColorSchemesManager.xml";
const THEMES_FOLDER: &str = "themes/";
const SCHEMES_FOLDER: &str = "colorSchemes/";
const THEME_SUFFIX: &str = ".theme.json";
const SCHEME_SUFFIX: &str = ".xml";

/// What a jar entry is to the theme keys.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Entry {
    UiMetadata,
    DefaultSchemes,
    /// Every theme the IDE ships: each uses keys its metadata leaves out.
    BundledTheme,
    /// Every editor colour scheme the IDE ships: the default manager names only some of their keys.
    BundledScheme,
}

fn is_between(name: &str, folder: &str, suffix: &str) -> bool {
    name.strip_prefix(folder)
        .and_then(|rest| rest.strip_suffix(suffix))
        .is_some_and(|stem| !stem.is_empty())
}

fn kind(name: &str) -> Option<Entry> {
    match name {
        UI_METADATA => return Some(Entry::UiMetadata),
        SCHEMES => return Some(Entry::DefaultSchemes),
        _ => {}
    }
    if is_between(name, THEMES_FOLDER, THEME_SUFFIX) {
        return Some(Entry::BundledTheme);
    }
    let is_scheme = [THEMES_FOLDER, SCHEMES_FOLDER]
        .iter()
        .any(|folder| is_between(name, folder, SCHEME_SUFFIX));
    is_scheme.then_some(Entry::BundledScheme)
}

fn read_jars(ide_home: &Path, build: String) -> Result<ThemeKeys> {
    let files = jar::read(ide_home, kind)?;
    let missing = |entry| Error::NoThemeFile {
        ide_home: ide_home.to_path_buf(),
        build: build.clone(),
        entry,
    };
    let all_of = |wanted: Entry| files.iter().filter(move |file| file.kind == wanted);
    let metadata = all_of(Entry::UiMetadata)
        .next()
        .ok_or_else(|| missing(UI_METADATA))?;
    let schemes = all_of(Entry::DefaultSchemes)
        .next()
        .ok_or_else(|| missing(SCHEMES))?;
    let themes = all_of(Entry::BundledTheme)
        .map(|file| keys::bundled_theme(&file.name, &file.text))
        .collect::<Result<Vec<_>>>()?;
    let all_schemes: Vec<&str> = std::iter::once(schemes)
        .chain(all_of(Entry::BundledScheme))
        .map(|file| file.text.as_str())
        .collect();
    let documented = keys::ui_metadata(&metadata.name, &metadata.text)?;
    keys::assemble(build, documented, &themes, &all_schemes.join("\n"))
}

pub(crate) fn load(ide_home: &Path, cache: &Cache) -> Result<ThemeKeys> {
    // A folder without the file is not an IDE; any other failure to read it says why
    let build_file = ide_home.join(BUILD_FILE);
    let text = fs::read_to_string(&build_file).map_err(|error| match error.kind() {
        ErrorKind::NotFound => Error::NotAnIde(ide_home.to_path_buf()),
        _ => Error::file(FileAction::Read, &build_file)(error),
    })?;
    let build = text.trim().to_owned();
    if let Some(cached) = cache.load(&build) {
        return Ok(cached);
    }
    let keys = read_jars(ide_home, build)?;
    cache.store(&keys)?;
    Ok(keys)
}
