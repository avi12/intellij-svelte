//! Where the models of the IDE builds are kept (`~/.intellij-svelte/models`), so an IDE is read
//! once. A file name holds the shape's version, so projects on two releases of the framework do not
//! overwrite each other's models.

use std::fs;
use std::path::{Path, PathBuf};

use rayon::prelude::*;
use serde::Serialize;

use crate::error::{Error, Result};
use crate::metadata::merge::{merge_models, BUILD_SEPARATOR};
use crate::metadata::model::Model;

/// The version of the model's shape; a cached model of another version is dumped again.
const SCHEMA_VERSION: u32 = 2;
/// The shape before it, which still does for a generator that reads no Kotlin declarations.
const EARLIER_SCHEMA_VERSION: u32 = 1;
const BUILD_FILE: &str = "build.txt";

/// The build number of an IDE, which names its model in the cache.
pub fn ide_build(ide_home: &Path) -> Result<String> {
    let file = ide_home.join(BUILD_FILE);
    let text = fs::read_to_string(&file).map_err(|_| {
        Error::Build(format!(
            "{} is not an IDE folder (no {BUILD_FILE}): pass the folder that holds bin and lib as --ide",
            ide_home.display()
        ))
    })?;
    Ok(text.trim().to_owned())
}

/// The Gradle properties of one run of the dumper in `tooling/metadata`.
#[derive(Debug, Serialize)]
pub struct Dump {
    /// The IDE folder to read.
    pub ide: String,
    /// Where the model goes.
    pub out: String,
    /// Where the icon names go, when they are wanted too.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icons: Option<String>,
}

fn forward_slashes(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/")
}

fn merged(builds: &str, read: impl Fn(&str) -> Option<Model> + Send + Sync) -> Option<Model> {
    let names: Vec<&str> = builds.split(BUILD_SEPARATOR).collect();
    let models: Option<Vec<Model>> = names.into_par_iter().map(read).collect();
    merge_models(models?)
}

/// The cache of models and icon names.
#[derive(Debug)]
pub struct ModelCache {
    folder: PathBuf,
}

impl ModelCache {
    /// The cache of the user who runs this.
    pub fn of_user() -> Result<Self> {
        let home = std::env::home_dir().ok_or_else(|| {
            Error::Build("cannot find the home folder, where the metadata models are cached".into())
        })?;
        Ok(Self {
            folder: home.join(".intellij-svelte").join("models"),
        })
    }

    /// Where the model of a build is kept.
    pub fn model_path(&self, build: &str) -> PathBuf {
        self.folder.join(format!("{build}.v{SCHEMA_VERSION}.json"))
    }

    fn icons_path(&self, build: &str) -> PathBuf {
        self.folder.join(format!("{build}.icons.json"))
    }

    /// What the dumper is told in order to read an IDE into this cache.
    pub fn dump(&self, ide_home: &Path, should_dump_icons: bool) -> Result<Dump> {
        let build = ide_build(ide_home)?;
        let ide = std::path::absolute(ide_home)
            .map_err(|error| Error::Build(format!("{}: {error}", ide_home.display())))?;
        Ok(Dump {
            ide: forward_slashes(&ide),
            out: forward_slashes(&self.model_path(&build)),
            icons: should_dump_icons.then(|| forward_slashes(&self.icons_path(&build))),
        })
    }

    /// The model of a build, or of several joined by `+` merged; nothing when one was never dumped
    /// or was written by another version of the dumper.
    pub fn load(&self, builds: &str) -> Option<Model> {
        merged(builds, |build| self.current(build))
    }

    /// Like [`ModelCache::load`], but a model of the earlier shape will do: for a generator that
    /// reads no Kotlin declarations, which must check a file made from a build that is no longer
    /// installed.
    pub fn load_any_shape(&self, builds: &str) -> Option<Model> {
        merged(builds, |build| {
            self.current(build).or_else(|| self.earlier(build))
        })
    }

    fn current(&self, build: &str) -> Option<Model> {
        read_model(&self.model_path(build))
            .ok()
            .filter(|model| model.schema_version == SCHEMA_VERSION)
    }

    fn earlier(&self, build: &str) -> Option<Model> {
        let mut model = read_model(&self.folder.join(format!("{build}.json"))).ok()?;
        let is_earlier = model.schema_version == EARLIER_SCHEMA_VERSION;
        model.schema_version = SCHEMA_VERSION;
        is_earlier.then_some(model)
    }

    /// The names of the icons of a build; nothing when they were never dumped.
    pub fn load_icons(&self, build: &str) -> Result<Option<Vec<String>>> {
        let file = self.icons_path(build);
        if !file.exists() {
            return Ok(None);
        }
        let bytes = read(&file)?;
        serde_json::from_slice(&bytes)
            .map(Some)
            .map_err(|error| Error::Build(format!("{}: {error}", file.display())))
    }
}

fn read(file: &Path) -> Result<Vec<u8>> {
    fs::read(file).map_err(|error| Error::Build(format!("cannot read {}: {error}", file.display())))
}

/// Reads a `model.json`.
pub(crate) fn read_model(file: &Path) -> Result<Model> {
    let bytes = read(file)?;
    serde_json::from_slice(&bytes).map_err(|error| {
        Error::Build(format!(
            "{} is not a metadata model: {error}",
            file.display()
        ))
    })
}
