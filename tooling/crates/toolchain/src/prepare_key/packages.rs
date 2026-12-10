//! The nearest lock file and `package.json` above the project: what decides the packages its code
//! imports.

use std::path::{Path, MAIN_SEPARATOR};

use crate::prepare_key::walk::WalkedFile;
use crate::prepare_key::MANIFEST;

const LOCK_FILES: [&str; 5] = [
    "bun.lock",
    "bun.lockb",
    "package-lock.json",
    "pnpm-lock.yaml",
    "yarn.lock",
];

/// The package files from the project up to the first folder with a lock file, which is the
/// workspace's root, each named by its path from the project.
pub(super) fn package_files(root: &Path) -> Vec<WalkedFile> {
    let mut found = Vec::new();
    for (i_depth, folder) in root.ancestors().enumerate() {
        let climb = format!("..{MAIN_SEPARATOR}").repeat(i_depth);
        let mut is_workspace_root = false;
        for name in LOCK_FILES.into_iter().chain([MANIFEST]) {
            let absolute = folder.join(name);
            if !absolute.exists() {
                continue;
            }

            is_workspace_root |= name != MANIFEST;
            found.push(WalkedFile {
                relative: format!("{climb}{name}"),
                absolute,
            });
        }

        if is_workspace_root {
            break;
        }
    }

    found
}
