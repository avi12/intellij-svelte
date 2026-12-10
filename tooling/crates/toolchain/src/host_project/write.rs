//! The host project of one plugin: the template, the descriptor, the host's properties and the
//! files the entrypoint kinds add.

use std::collections::HashSet;
use std::fs;
use std::path::Path;

use rayon::prelude::*;
use serde::Deserialize;

use crate::error::{Error, Result};
use crate::host_project::files;
use crate::host_project::namespace::Namespace;
use crate::host_project::properties::render_host_properties;
use crate::host_project::protocol::assert_protocol_pair;
use crate::host_project::template::{copy_host_template, TemplateCopy, SKIPPED_FOLDERS, SOURCES};
use crate::i18n::JsMap;
use crate::javascript::path::resolve;
use crate::manifest::HostPlace;

/// A build of its own inside the sources.
const SPLIT_BUILD: &str = "src/split";

/// A file a kind adds to the host project.
#[derive(Debug, Clone, Deserialize)]
#[serde(untagged, deny_unknown_fields)]
pub enum HostFile {
    /// A file written from text.
    Content {
        /// What it holds.
        content: String,
    },
    /// A copy of a file of the plugin's project.
    #[serde(rename_all = "camelCase")]
    Copy {
        /// The file, relative to the project folder.
        copy_from: String,
        /// The entrypoint that asked for it, for the error when it is missing.
        named_by: String,
        /// Whether a missing file is skipped instead of failing the build.
        #[serde(default)]
        is_optional: bool,
    },
}

/// What the host and the build agree on, as `host-contract.ts` names it.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct HostContract {
    /// The package the host's sources are written in.
    pub host_package: String,
    /// Where the host project holds the plugin's own Java code.
    pub user_code_folder: String,
    /// The descriptor, in the resources.
    pub plugin_xml_file: String,
    /// The resource the host reads its per-plugin values from.
    pub host_properties_file: String,
    /// The protocol version the package's built code speaks.
    pub protocol_version: u32,
}

/// Everything that makes the template one plugin's host.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct HostProject {
    /// The Kotlin host the package ships.
    pub template: String,
    /// Where the host goes.
    pub host_directory: String,
    /// The plugin's id.
    pub plugin_id: String,
    /// The text of `plugin.xml`.
    pub plugin_xml: String,
    /// What the host reads from its properties.
    pub properties: JsMap<String>,
    /// The project folder the copied files are relative to.
    pub root: String,
    /// The files the entrypoint kinds add, by their path in the host project.
    pub files: JsMap<HostFile>,
    /// The names shared with the host.
    pub contract: HostContract,
}

/// Copies the Kotlin host the package ships into the project's output folder and writes what makes
/// it this plugin: the descriptor, the host's properties and the planned files.
pub fn write_host_project(project: &HostProject) -> Result<()> {
    let template = Path::new(&project.template);
    let host_directory = Path::new(&project.host_directory);
    let contract = &project.contract;
    // Before anything is touched, so a host the plugin could not talk to leaves the previous one
    // standing
    assert_protocol_pair(template, contract.protocol_version)?;
    // A source the host no longer has must not stay from an earlier copy; the ones it still has are
    // left in place, so that a regeneration writes only what changed
    remove_stale(project, SOURCES)?;
    let namespace = Namespace::new(&contract.host_package, &project.plugin_id);
    copy_host_template(&TemplateCopy {
        template,
        host_directory,
        is_build_only: false,
        namespace: Some(&namespace),
    })?;
    let resources = host_directory.join(HostPlace::Resources.path());
    files::write(
        &resources.join(&contract.plugin_xml_file),
        &project.plugin_xml,
    )?;
    let properties = project
        .properties
        .iter()
        .map(|(key, value)| (key.as_str(), value.as_str()));
    files::write(
        &resources.join(&contract.host_properties_file),
        render_host_properties(properties),
    )?;
    let planned: Vec<_> = project.files.iter().collect();
    planned.par_iter().try_for_each(|(relative, file)| {
        write_host_file(&host_directory.join(relative), file, &project.root)
    })
}

fn write_host_file(target: &Path, file: &HostFile, root: &str) -> Result<()> {
    files::create_parent(target)?;
    let (copy_from, named_by, is_optional) = match file {
        HostFile::Content { content } => return files::write(target, content),
        HostFile::Copy {
            copy_from,
            named_by,
            is_optional,
        } => (copy_from, named_by, *is_optional),
    };

    let source = resolve(&[root, copy_from]);
    let source = Path::new(&source);
    if source.exists() {
        return files::replace(source, target);
    }
    if is_optional {
        return Ok(());
    }
    Err(Error::Build(format!(
        "{named_by}: there is no file \"{copy_from}\" in {}. Paths are relative to the project \
         folder.",
        resolve(&[root])
    )))
}

/// Removes what the template does not have under `folder`: generated files, which are written
/// again, and sources of an earlier host. Gradle's own folders in `src/split` and the plugin's Java
/// code, which `buildUserCode` wrote, stay.
fn remove_stale(project: &HostProject, folder: &str) -> Result<()> {
    let target = Path::new(&project.host_directory).join(folder);
    if !target.exists() {
        return Ok(());
    }

    let template = Path::new(&project.template).join(folder);
    let of_template: HashSet<_> = files::entries(&template)?
        .iter()
        .map(fs::DirEntry::file_name)
        .collect();
    let is_split = folder.starts_with(SPLIT_BUILD);
    files::entries(&target)?.par_iter().try_for_each(|entry| {
        let name = entry.file_name();
        let relative = format!("{folder}/{}", name.to_string_lossy());
        let is_gradle_folder = SKIPPED_FOLDERS.iter().any(|skipped| name == *skipped);
        let is_kept =
            relative == project.contract.user_code_folder || (is_split && is_gradle_folder);
        if is_kept {
            return Ok(());
        }

        let path = entry.path();
        let is_folder = files::naming(&path, entry.file_type())?.is_dir();
        match (of_template.contains(&name), is_folder) {
            (true, true) => remove_stale(project, &relative),
            (true, false) => Ok(()),
            (false, true) => files::naming(&path, fs::remove_dir_all(&path)),
            (false, false) => files::naming(&path, fs::remove_file(&path)),
        }
    })
}
