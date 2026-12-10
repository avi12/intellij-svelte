//! The copy of the Kotlin host over a host project, writing only what differs.

use std::fs;
use std::path::Path;

use rayon::prelude::*;

use crate::error::Result;
use crate::host_project::files;
use crate::host_project::namespace::Namespace;

pub(super) const SOURCES: &str = "src";
/// Gradle's own folders, the IDE platform plugin's (with its sandbox IDE) and the app, which are no
/// part of the template.
pub(crate) const SKIPPED_FOLDERS: [&str; 5] =
    ["build", ".gradle", ".kotlin", ".intellijPlatform", "app"];

/// What to copy where.
#[derive(Debug, Clone, Copy)]
pub struct TemplateCopy<'paths> {
    /// The Kotlin host the package ships.
    pub template: &'paths Path,
    /// The host project.
    pub host_directory: &'paths Path,
    /// Whether only the build's own files are wanted, without the host's sources.
    pub is_build_only: bool,
    /// The plugin whose package the project's files are already in.
    pub namespace: Option<&'paths Namespace>,
}

/// Copies the Kotlin host the package ships over a host project.
pub fn copy_host_template(copy: &TemplateCopy<'_>) -> Result<()> {
    copy_entry(copy, copy.template, copy.host_directory)
}

fn copy_entry(copy: &TemplateCopy<'_>, source: &Path, destination: &Path) -> Result<()> {
    let name = source.file_name().unwrap_or_default();
    let is_skipped = SKIPPED_FOLDERS.iter().any(|skipped| name == *skipped);
    let is_unwanted_source = copy.is_build_only && name == SOURCES;
    let is_left_out = is_skipped || is_unwanted_source;
    if is_left_out {
        return Ok(());
    }

    if files::naming(source, fs::metadata(source))?.is_dir() {
        files::naming(destination, fs::create_dir_all(destination))?;
        return files::entries(source)?.par_iter().try_for_each(|entry| {
            copy_entry(copy, &entry.path(), &destination.join(entry.file_name()))
        });
    }

    // A file the running Gradle holds open (its wrapper jar) cannot be replaced on Windows, and
    // need not be when it is the same
    let is_unchanged = is_same_file(copy.namespace, source, destination)?;
    if is_unchanged {
        return Ok(());
    }

    files::create_parent(destination)?;
    files::replace(source, destination)
}

/// Whether the host project holds `source` as it would be written: in the plugin's package, once it
/// has an id.
fn is_same_file(namespace: Option<&Namespace>, source: &Path, destination: &Path) -> Result<bool> {
    // One question of the file system for each side: a host has hundreds of files, and each
    // question is felt on Windows
    let Ok(found) = fs::metadata(destination) else {
        return Ok(false);
    };
    if found.is_dir() {
        return Ok(false);
    }

    let wanted = files::naming(source, fs::read(source))?;
    let held = files::naming(destination, fs::read(destination))?;
    let is_identical = wanted == held;
    if is_identical {
        return Ok(true);
    }
    let Some(namespace) = namespace else {
        return Ok(false);
    };
    let wanted = String::from_utf8_lossy(&wanted);
    Ok(String::from_utf8_lossy(&held) == namespace.text(source, &wanted))
}

#[cfg(test)]
mod tests {
    use std::fs;

    use crate::host_project::template::{copy_host_template, TemplateCopy};

    #[test]
    fn the_sandbox_ide_and_gradles_folders_stay_behind() {
        let folder = tempfile::tempdir().unwrap();
        let template = folder.path().join("template");
        let host_directory = folder.path().join("host");
        for file in [".intellijPlatform/sandbox/a.jar", "build/b.jar", "gradlew"] {
            let file = template.join(file);
            fs::create_dir_all(file.parent().unwrap()).unwrap();
            fs::write(file, "x").unwrap();
        }
        copy_host_template(&TemplateCopy {
            template: &template,
            host_directory: &host_directory,
            is_build_only: false,
            namespace: None,
        })
        .unwrap();
        let copied: Vec<_> = fs::read_dir(&host_directory)
            .unwrap()
            .map(|entry| entry.unwrap().file_name())
            .collect();
        assert_eq!(copied, ["gradlew"]);
    }
}
