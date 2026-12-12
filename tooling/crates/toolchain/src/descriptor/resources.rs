//! Which resource files a contribution of a development run reads, so that editing one applies like
//! editing the contribution: its stamp changes, and the host registers it again, reading the file
//! from disk.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use indexmap::IndexMap;
use rayon::prelude::*;
use sha1::{Digest, Sha1};
use tool_folders::TOOL_FOLDERS;

use crate::error::{Error, Result};
use crate::javascript::collate::locale_compare;
use crate::manifest::{HostPlace, PlannedFile};

const DESCRIPTORS_PREFIX: &str = "META-INF/";
const BUNDLE_SUFFIX: &str = ".properties";
const LOCKED: &str = "locked";

/// A digest of each resource's content, by its path inside the resources.
type Digests = IndexMap<String, String>;

/// The lowercase hex of a digest.
pub(super) fn hex(digest: &[u8]) -> String {
    let pairs: Vec<String> = digest.iter().map(|byte| format!("{byte:02x}")).collect();
    pairs.concat()
}

/// A file the build cannot read, named.
pub(super) fn read_error(path: &Path, error: &io::Error) -> Error {
    Error::Build(format!("cannot read {}: {error}", path.display()))
}

/// The path of a resource inside the resources, for a file of the host project that is one.
fn resource_of(to: &str) -> Option<&str> {
    to.strip_prefix(HostPlace::Resources.path())?
        .strip_prefix('/')
        .filter(|resource| !resource.starts_with(DESCRIPTORS_PREFIX))
}

/// Where a resource's content is.
enum Content<'a> {
    Text(&'a str),
    File(PathBuf),
}

/// The resources found so far, by their path inside the resources, in the order found.
type Found<'a> = Vec<(String, Content<'a>)>;

/// Adds the file `from`, which lands at `to`, when it is a resource.
fn find_file(found: &mut Found<'_>, to: &str, from: PathBuf) {
    if let Some(resource) = resource_of(to) {
        found.push((resource.to_owned(), Content::File(from)));
    }
}

/// Adds every file under `folder`, which lands at `to`.
fn find_in_folder(found: &mut Found<'_>, to: &str, folder: &Path) -> Result<()> {
    let entries = match fs::read_dir(folder) {
        Ok(entries) => entries,
        // Removed since it was found
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(read_error(folder, &error)),
    };
    for entry in entries.flatten() {
        let name = entry.file_name();
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        let is_tool_folder = kind.is_dir() && TOOL_FOLDERS.iter().any(|skipped| name == *skipped);
        if is_tool_folder {
            continue;
        }
        let inside = format!("{to}/{}", name.to_string_lossy());
        if kind.is_dir() {
            find_in_folder(found, &inside, &entry.path())?;
        } else if kind.is_file() {
            find_file(found, &inside, entry.path());
        }
    }
    Ok(())
}

/// The digest of a resource, or nothing for a file removed since it was found. A locked file gets a
/// digest no content has, so the next preparation sees it change.
fn digest_of(content: &Content<'_>) -> Option<String> {
    match content {
        Content::Text(text) => Some(hex(&Sha1::digest(text))),
        Content::File(path) => match fs::read(path) {
            Ok(bytes) => Some(hex(&Sha1::digest(bytes))),
            Err(error) if error.kind() == io::ErrorKind::NotFound => None,
            Err(_) => Some(LOCKED.to_owned()),
        },
    }
}

/// The plugin's resources among the planned files, but for its descriptors. The files are read and
/// digested in parallel; the answer is in the order they were planned.
pub(super) fn resource_digests<'a>(
    files: impl IntoIterator<Item = &'a PlannedFile>,
) -> Result<Digests> {
    let mut found = Found::new();
    for file in files {
        match file {
            PlannedFile::Text { to, text } => {
                if let Some(resource) = resource_of(to) {
                    found.push((resource.to_owned(), Content::Text(text)));
                }
            }
            PlannedFile::Copy { from, to } => {
                let from = Path::new(from);
                let metadata = fs::metadata(from).map_err(|error| read_error(from, &error))?;
                if metadata.is_dir() {
                    find_in_folder(&mut found, to, from)?;
                } else {
                    find_file(&mut found, to, from.to_path_buf());
                }
            }
        }
    }
    let digests: Vec<(String, String)> = found
        .into_par_iter()
        .filter_map(|(resource, content)| Some((resource, digest_of(&content)?)))
        .collect();
    Ok(digests.into_iter().collect())
}

/// The extension of a `/` path with its dot, as `path.posix.extname` gives it.
fn extension_of(path: &str) -> &str {
    let name = path.rsplit('/').next().unwrap_or_default();
    let is_parent_folder = name == "..";
    if is_parent_folder {
        return "";
    }
    match name.rfind('.') {
        Some(0) | None => "",
        Some(dot) => name.get(dot..).unwrap_or_default(),
    }
}

/// Whether what follows a bundle's name is the language of one of its files: `_fr`, `_pt_BR`.
fn is_bundle_locale(rest: &str) -> bool {
    let is_part =
        |part: &str| !part.is_empty() && part.bytes().all(|byte| byte.is_ascii_alphanumeric());
    rest.is_empty()
        || rest
            .strip_prefix('_')
            .is_some_and(|parts| parts.split('_').all(is_part))
}

/// Whether an attribute's value names the resource: its path, its file name, or the bundle it is a
/// language of.
fn is_naming(value: &str, resource: &str) -> bool {
    let named = value.strip_prefix('/').unwrap_or(value);
    if named.is_empty() {
        return false;
    }

    let stem = resource
        .strip_suffix(extension_of(resource))
        .unwrap_or(resource);
    let is_path = resource == named || stem == named;
    // `bundledKeymap` names a file of `keymaps/` by its name alone
    let is_file_name = !extension_of(named).is_empty()
        && resource
            .strip_suffix(named)
            .is_some_and(|folder| folder.ends_with('/'));
    let bundle = named.replace('.', "/");
    let is_bundle = resource.ends_with(BUNDLE_SUFFIX)
        && stem.strip_prefix(&bundle).is_some_and(is_bundle_locale);
    is_path || is_file_name || is_bundle
}

/// The resources a contribution reads, by what its attributes' values name, sorted.
pub(super) fn resources_named<'a>(
    values: &[&str],
    resources: impl Iterator<Item = &'a str>,
) -> Vec<&'a str> {
    let mut named: Vec<&str> = resources
        .filter(|resource| values.iter().any(|value| is_naming(value, resource)))
        .collect();
    named.sort_by(|left, right| locale_compare(left, right));
    named
}
