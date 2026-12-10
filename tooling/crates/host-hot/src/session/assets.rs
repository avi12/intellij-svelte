//! The project's `public` and `assets` files, copied into the plugin as they are added, changed or
//! removed. This runs as the watcher reports them, ahead of any build, so a file is there before
//! the code that names it arrives.

use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use crate::contract::APP;
use crate::error::{Error, Result};
use crate::host::snapshot::files_under;
use crate::jvm::attach::install::{copy_changed, sandbox_plugin};
use crate::report::Report;

/// `PUBLIC_DIRECTORY` and `ASSETS_DIRECTORY` of `src/pipeline/host/host-contract.ts`.
const SHIPPED_FOLDERS: [&str; 2] = ["public", "assets"];

/// Every `app` folder a development run of the plugin may read: the host project's, the built
/// sandbox's and the installed plugin's.
fn app_folders(report: &Report) -> Vec<PathBuf> {
    let name = &report.plugin_name;
    let installed = report
        .plugins_folder
        .as_ref()
        .map(|plugins| plugins.join(name));
    [
        Some(report.host_directory.clone()),
        sandbox_plugin(&report.host_directory, name),
        installed,
    ]
    .into_iter()
    .flatten()
    .map(|folder| folder.join(APP))
    .filter(|app| app.is_dir())
    .collect()
}

fn is_shipped(relative: &Path) -> bool {
    SHIPPED_FOLDERS
        .iter()
        .any(|folder| relative.starts_with(folder))
}

/// Brings one file of the project, if it is a shipped one, to every `app` folder.
fn mirror(root: &Path, apps: &[PathBuf], file: &Path) -> Result<()> {
    let Ok(relative) = file.strip_prefix(root) else {
        return Ok(());
    };
    if !is_shipped(relative) {
        return Ok(());
    }
    for app in apps {
        let target = app.join(relative);
        if file.is_file() {
            copy_changed(file, &target)?;
            continue;
        }
        match std::fs::remove_file(&target) {
            Err(source) if source.kind() != ErrorKind::NotFound => {
                return Err(Error::file(&target, source));
            }
            _ => {}
        }
    }
    Ok(())
}

fn say_not_copied(error: &Error) {
    eprintln!("A file of public/ or assets/ did not reach the plugin: {error}");
}

/// Copies a changed file, or removes a deleted one.
pub(super) fn sync(report: &Report, file: &Path) {
    let root = &report.sources.root;
    // Asked first, as finding the folders reads the disk and most edits are of sources
    if !file.strip_prefix(root).is_ok_and(is_shipped) {
        return;
    }
    if let Err(error) = mirror(root, &app_folders(report), file) {
        say_not_copied(&error);
    }
}

/// Copies every shipped file, for what changed while no run watched.
pub(super) fn sync_all(report: &Report) {
    let root = &report.sources.root;
    let apps = app_folders(report);
    for folder in SHIPPED_FOLDERS {
        for file in files_under(&root.join(folder)) {
            if let Err(error) = mirror(root, &apps, &file) {
                say_not_copied(&error);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use crate::session::assets::*;

    #[test]
    fn an_added_changed_or_removed_asset_reaches_every_app_folder() -> Result<()> {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().join("project");
        let apps = [
            folder.path().join("host/app"),
            folder.path().join("installed/app"),
        ];
        let icon = root.join("public/icons/model-1.svg");
        fs::create_dir_all(root.join("public/icons")).unwrap();
        for text in ["new", "changed"] {
            fs::write(&icon, text).unwrap();
            mirror(&root, &apps, &icon)?;
            for app in &apps {
                let copy = app.join("public/icons/model-1.svg");
                assert_eq!(fs::read_to_string(copy).unwrap(), text);
            }
        }
        fs::remove_file(&icon).unwrap();
        mirror(&root, &apps, &icon)?;
        assert!(apps
            .iter()
            .all(|app| !app.join("public/icons/model-1.svg").exists()));
        Ok(())
    }

    #[test]
    fn a_source_file_is_not_copied() -> Result<()> {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().join("project");
        let apps = [folder.path().join("app")];
        fs::create_dir_all(root.join("src")).unwrap();
        fs::write(root.join("src/a.ts"), "a").unwrap();
        mirror(&root, &apps, &root.join("src/a.ts"))?;
        assert!(!apps.iter().any(|app| app.join("src/a.ts").exists()));
        Ok(())
    }
}
