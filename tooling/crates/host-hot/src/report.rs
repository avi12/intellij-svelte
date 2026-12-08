//! What the preparing child found, which only JavaScript can: the project's config, its entrypoints
//! and the IDE (`src/cli/dev/dev-report.ts`; `tests/report.json` is the example both sides check).

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use serde::Deserialize;

use crate::error::{Error, Result};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct Report {
    pub(crate) host_directory: PathBuf,
    /// The folder `prepare` writes into, whose changes are not the project's.
    pub(crate) out_directory: PathBuf,
    pub(crate) sources: Sources,
    /// Folders outside the project whose files the plugin imports.
    pub(crate) watch_folders: Vec<PathBuf>,
    /// The Gradle properties of the run.
    pub(crate) properties: BTreeMap<String, String>,
    pub(crate) plugin_name: String,
    /// The folder the host of a development run is talked to through.
    pub(crate) exchange: PathBuf,
    pub(crate) java_home: Option<PathBuf>,
    pub(crate) ide_home: Option<PathBuf>,
    /// The plugins folder of the developer's own IDE; absent for a sandbox run.
    pub(crate) plugins_folder: Option<PathBuf>,
    /// The folder of the test IDE; absent outside a sandbox run.
    pub(crate) test_ide: Option<PathBuf>,
    /// What a sandbox IDE is started with.
    pub(crate) ide_arguments: Vec<String>,
    /// Extension points the IDE cannot add or remove while it runs.
    pub(crate) non_dynamic_points: Vec<String>,
    pub(crate) framework: Framework,
    pub(crate) restart_inputs: Vec<RestartInput>,
}

/// What the host project is generated from.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct Sources {
    pub(crate) root: PathBuf,
    pub(crate) config_file: PathBuf,
    pub(crate) entrypoints_directory: PathBuf,
    pub(crate) entrypoints: Vec<PathBuf>,
    pub(crate) alias: BTreeMap<String, String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct Framework {
    /// The Kotlin host's sources.
    pub(crate) host_sources: PathBuf,
    /// The sources and build script a linked (not an installed) package has.
    pub(crate) sources: Option<PathBuf>,
    pub(crate) build_script: Option<PathBuf>,
    /// What a linked package's build addons are made from: preparing again rebuilds them.
    pub(crate) native_sources: Vec<PathBuf>,
}

/// An input a running loop cannot apply, and what to do about a change to it.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct RestartInput {
    pub(crate) path: PathBuf,
    pub(crate) advice: String,
}

pub(crate) fn read(file: &Path) -> Result<Report> {
    let text = std::fs::read(file).map_err(|source| Error::file(file, source))?;
    serde_json::from_slice(&text).map_err(|source| Error::Json {
        path: file.to_path_buf(),
        source,
    })
}

#[cfg(test)]
mod tests {
    use crate::report::*;

    #[test]
    fn the_example_the_typescript_side_checks_is_read() {
        let file = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/report.json");
        assert_eq!(read(&file).unwrap().plugin_name, "example");
    }
}
