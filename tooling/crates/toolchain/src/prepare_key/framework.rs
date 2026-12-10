//! What intellij-svelte itself is made of, by size and time of write: the CLI's code, its build,
//! the host, the metadata tool and the built addons and tools.

use std::path::Path;

use rayon::prelude::*;

use crate::error::Result;
use crate::host_project::SKIPPED_FOLDERS;
use crate::prepare_key::walk::{walk_files, WalkedFile};
use crate::prepare_key::{hash, MANIFEST};

const MAX_FILES: usize = 20_000;
const FOLDERS: [&str; 4] = ["src", "dist", "host", "tooling/metadata"];
const INSTALLED_PACKAGES: &str = "node_modules";
/// The built addons and tools, which the plugin loads and the dev loop runs, beside the cargo
/// folder's many files.
const BINARIES: &str = "target/release";
const BINARIES_IGNORED: [&str; 5] = ["deps", "build", "incremental", ".fingerprint", "examples"];
const BINARY_EXTENSIONS: [&str; 5] = ["node", "dll", "exe", "so", "dylib"];

/// The files under one folder of the framework, named from the framework's root; none when there
/// are too many.
fn files_of(root: &Path, folder: &str, ignored: &[&str]) -> Result<Vec<WalkedFile>> {
    let found = walk_files(&root.join(folder), ignored, MAX_FILES)?.unwrap_or_default();
    Ok(found
        .into_iter()
        .map(|file| WalkedFile {
            relative: format!("{folder}/{}", file.relative),
            absolute: file.absolute,
        })
        .collect())
}

fn is_binary(file: &WalkedFile) -> bool {
    file.absolute
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| BINARY_EXTENSIONS.contains(&extension))
}

/// The hash of the framework in `root`.
pub(super) fn signature(root: &Path) -> Result<String> {
    let mut files = vec![WalkedFile {
        relative: MANIFEST.to_owned(),
        absolute: root.join(MANIFEST),
    }];
    // The host's build output and sandbox IDE are many files, and none of them is the framework
    let ignored: Vec<&str> = SKIPPED_FOLDERS
        .into_iter()
        .chain([INSTALLED_PACKAGES])
        .collect();
    let (folders, binaries) = rayon::join(
        || {
            let walked = FOLDERS.par_iter();
            walked
                .map(|folder| files_of(root, folder, &ignored))
                .collect::<Result<Vec<_>>>()
        },
        || files_of(root, BINARIES, &BINARIES_IGNORED),
    );
    files.extend(folders?.into_iter().flatten());
    files.extend(binaries?.into_iter().filter(is_binary));
    Ok(hash::signatures(&files))
}
