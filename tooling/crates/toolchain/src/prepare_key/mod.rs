//! The hash of everything `prepare` reads, so an equal hash means the same host project would be
//! written: the command line, the plugin's own files by content, the folders it declared besides,
//! the lock files above it, the IDE, the toolchain's environment, and the framework (its sources,
//! build, host and addons) by size and time of write.

mod framework;
mod hash;
mod packages;
#[cfg(test)]
mod tests;
mod walk;

use std::collections::BTreeMap;
use std::path::Path;

use indexmap::IndexMap;
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;

use crate::error::{from_json, to_json, Result};

/// Bumped when what the key covers changes, so no earlier key is taken for a current one.
const KEY_VERSION: u8 = 1;
const MAX_PROJECT_FILES: usize = 5000;
/// The file that describes a package.
const MANIFEST: &str = "package.json";
/// What `prepare` never reads from the project, whatever the depth: installed packages, history and
/// its own output.
const PROJECT_IGNORED: [&str; 3] = ["node_modules", ".git", ".intellij-svelte"];
/// The environment the toolchain reads, which a build can differ by.
const ENVIRONMENT: [&str; 3] = ["JAVA_HOME", "INTELLIJ_SVELTE_IDE_HOME", "NODE_ENV"];

/// What only the caller knows of a prepare.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Request {
    /// The plugin folder, absolute.
    root: String,
    /// The command and its flags as given, each value kept as the caller wrote it.
    flags: BTreeMap<String, Box<RawValue>>,
    /// The IDE's folder and build.
    ide: Option<Box<RawValue>>,
    /// The extra folders an earlier prepare reported.
    watched: Vec<String>,
    /// The version, platform and architecture of the JavaScript runtime.
    runtime: String,
    /// The folder of intellij-svelte itself.
    framework_root: String,
}

/// What a declared folder was found to be.
enum Watched {
    Missing,
    TooBig,
    Hashed(String),
}

/// What is hashed, in the order it is written.
#[derive(Serialize)]
struct Parts<'request> {
    version: u8,
    root: &'request str,
    flags: &'request BTreeMap<String, Box<RawValue>>,
    ide: Option<&'request RawValue>,
    environment: [Option<String>; 3],
    runtime: &'request str,
    project: String,
    packages: String,
    watched: IndexMap<&'request str, Option<String>>,
    framework: String,
}

/// `{ root, flags, ide?, watched, runtime, frameworkRoot }` to the key, or `null` when an input is
/// too big to read cheaply, which means the project cannot be vouched for.
///
/// # Errors
///
/// A file or folder that is there but cannot be read.
pub fn prepare_key(input: &str) -> Result<String> {
    let request: Request = from_json(input)?;
    to_json(&key_of(&request)?)
}

fn key_of(request: &Request) -> Result<Option<String>> {
    let root = Path::new(&request.root);
    // Each part reads files of its own, so they are all read side by side
    let ((project, found), (packages, framework)) = rayon::join(
        || {
            rayon::join(
                || hash_folder(root),
                || {
                    let folders = request.watched.par_iter();
                    folders.map(|folder| watch(folder)).collect::<Vec<_>>()
                },
            )
        },
        || {
            rayon::join(
                || hash::contents(&packages::package_files(root)),
                || framework::signature(Path::new(&request.framework_root)),
            )
        },
    );
    let Some(project) = project? else {
        return Ok(None);
    };

    let mut watched = IndexMap::new();
    for (folder, found) in request.watched.iter().zip(found) {
        let contents = match found? {
            Watched::Missing => None,
            Watched::Hashed(contents) => Some(contents),
            Watched::TooBig => return Ok(None),
        };
        watched.insert(folder.as_str(), contents);
    }

    let parts = Parts {
        version: KEY_VERSION,
        root: &request.root,
        flags: &request.flags,
        ide: request.ide.as_deref(),
        environment: ENVIRONMENT.map(|name| std::env::var(name).ok()),
        runtime: &request.runtime,
        project,
        packages: packages?,
        watched,
        framework: framework?,
    };
    Ok(Some(hash::text(&to_json(&parts)?)))
}

/// The hash of a folder's files by content, or nothing for a folder with too many.
fn hash_folder(folder: &Path) -> Result<Option<String>> {
    walk::walk_files(folder, &PROJECT_IGNORED, MAX_PROJECT_FILES)?
        .map(|files| hash::contents(&files))
        .transpose()
}

fn watch(folder: &str) -> Result<Watched> {
    let path = Path::new(folder);
    if !path.exists() {
        return Ok(Watched::Missing);
    }

    Ok(hash_folder(path)?.map_or(Watched::TooBig, Watched::Hashed))
}
