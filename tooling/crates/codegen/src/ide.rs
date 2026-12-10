//! The IDE data a generator reads: metadata models and icon names, from the cache in
//! `~/.intellij-svelte/models`, or dumped now by the JVM tool in `tooling/metadata`.

use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Mutex, PoisonError};

use rayon::prelude::*;
use toolchain::metadata::{ide_build, merge_models, Model, ModelCache};

use crate::error::{Error, Result};
use crate::output;

pub(crate) const IDE_HOME_VARIABLE: &str = "INTELLIJ_SVELTE_IDE_HOME";
const DUMPER_PROJECT: &str = "tooling/metadata";
const DUMPER_TASK: &str = "run";
const JAVA_HOME: &str = "JAVA_HOME";
const GRADLE_WRAPPER: &str = if cfg!(windows) {
    "gradlew.bat"
} else {
    "gradlew"
};
/// What stands around the build number in the header of a file generated from a model.
const MODEL_HEADER: (&str, &str) = ("metadata model of ", ". Do not edit");

/// Two runs of the dumper would share one Gradle project, so they take turns.
static DUMPING: Mutex<()> = Mutex::new(());

/// The IDE folder the environment names.
pub(crate) fn environment_ide() -> Option<String> {
    std::env::var(IDE_HOME_VARIABLE).ok()
}

fn dump(root: &Path, cache: &ModelCache, ide_home: &Path, should_dump_icons: bool) -> Result<()> {
    let properties = cache.dump(ide_home, should_dump_icons)?;
    let project = std::path::absolute(root.join(DUMPER_PROJECT))
        .map_err(|source| Error::Dumper(source.to_string()))?;
    let java_home = toolchain::gradle_java_home(
        std::env::var(JAVA_HOME).ok().as_deref(),
        Some(&properties.ide),
    )?;
    let mut gradle = Command::new(project.join(GRADLE_WRAPPER));
    gradle
        .current_dir(&project)
        .arg(DUMPER_TASK)
        .arg(format!("-Pide={}", properties.ide))
        .arg(format!("-Pout={}", properties.out));
    if let Some(icons) = &properties.icons {
        gradle.arg(format!("-Picons={icons}"));
    }
    if let Some(java_home) = java_home {
        gradle.env(JAVA_HOME, java_home);
    }
    let _turn = DUMPING.lock().unwrap_or_else(PoisonError::into_inner);
    let status = gradle
        .status()
        .map_err(|source| Error::Dumper(source.to_string()))?;
    if status.success() {
        return Ok(());
    }
    Err(Error::Dumper(format!(
        "gradle {DUMPER_TASK} exited with {status}"
    )))
}

/// The model of an IDE folder: from the cache, or else dumped now, which takes some seconds.
fn model_of_folder(root: &Path, cache: &ModelCache, ide_home: &Path) -> Result<Model> {
    let build = ide_build(ide_home)?;
    if let Some(model) = cache.load(&build) {
        return Ok(model);
    }
    dump(root, cache, ide_home, false)?;
    cache
        .load(&build)
        .ok_or_else(|| Error::NotAModel(cache.model_path(&build)))
}

/// An IDE named as a folder is read from it; named as a build number, from the cache.
fn named_model(root: &Path, cache: &ModelCache, ide: &str) -> Result<Model> {
    if Path::new(ide).exists() {
        return model_of_folder(root, cache, Path::new(ide));
    }
    cache
        .load(ide)
        .ok_or_else(|| Error::UnknownIde(ide.to_owned()))
}

fn no_model(build: Option<String>) -> Error {
    Error::NoModel {
        build,
        variable: IDE_HOME_VARIABLE,
    }
}

/// The model a generator writes the package's typings from: the merge of the IDEs named (the IDE
/// the package targets first), or else of the builds `generated` was written from.
pub(crate) fn generation_model(root: &Path, ides: &[String], generated: &str) -> Result<Model> {
    let cache = ModelCache::of_user()?;
    let environment = environment_ide();
    let named = match &environment {
        Some(environment) if ides.is_empty() => std::slice::from_ref(environment),
        _ => ides,
    };
    if named.is_empty() {
        let build = output::generated_build(root, generated, MODEL_HEADER);
        let model = build
            .as_deref()
            .and_then(|build| cache.load_any_shape(build));
        return model.ok_or_else(|| no_model(build));
    }
    let models = named
        .par_iter()
        .map(|ide| named_model(root, &cache, ide))
        .collect::<Result<Vec<_>>>()?;
    merge_models(models).ok_or_else(|| no_model(None))
}

/// The model of the one IDE named, or else of the build `generated` was written from, in the
/// current shape: for a generator that reads Kotlin declarations.
pub(crate) fn current_model(root: &Path, ide: Option<&str>, generated: &str) -> Result<Model> {
    let cache = ModelCache::of_user()?;
    if let Some(ide_home) = ide.map(str::to_owned).or_else(environment_ide) {
        return model_of_folder(root, &cache, Path::new(&ide_home));
    }
    let build = output::generated_build(root, generated, MODEL_HEADER);
    let model = build.as_deref().and_then(|build| cache.load(build));
    model.ok_or_else(|| no_model(build))
}

/// The build number and the icon names of the IDE named, or else of the build `generated` was
/// written from.
pub(crate) fn icon_names(
    root: &Path,
    ide: Option<&str>,
    generated: &str,
    header: (&str, &str),
) -> Result<(String, Vec<String>)> {
    let cache = ModelCache::of_user()?;
    let ide_home = ide
        .map(str::to_owned)
        .or_else(environment_ide)
        .map(PathBuf::from);
    let Some(ide_home) = ide_home else {
        let build = output::generated_build(root, generated, header);
        let names = match &build {
            Some(build) => cache.load_icons(build)?,
            None => None,
        };
        let (Some(build), Some(names)) = (build.clone(), names) else {
            return Err(Error::NoIcons {
                build,
                variable: IDE_HOME_VARIABLE,
            });
        };
        return Ok((build, names));
    };
    let build = ide_build(&ide_home)?;
    if let Some(names) = cache.load_icons(&build)? {
        return Ok((build, names));
    }
    dump(root, &cache, &ide_home, true)?;
    let names = cache
        .load_icons(&build)?
        .ok_or_else(|| Error::Dumper(format!("it wrote no icon names for {build}")))?;
    Ok((build, names))
}
