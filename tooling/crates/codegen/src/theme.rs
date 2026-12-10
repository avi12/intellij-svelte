//! The typings a theme is written against, from the files the IDE ships. The keys of an IDE are
//! cached per build in `~/.intellij-svelte/themes`.

mod cache;
mod ide;
mod jar;
mod keys;
mod render;

use std::path::{Path, PathBuf};

use crate::error::{Error, Result};
use crate::ide::{environment_ide, IDE_HOME_VARIABLE};
use crate::output::{self, Output};

const OUTPUT_FILE: &str = "src/theme/generated/theme-keys.ts";
/// What stands around the build number in the header of the generated file.
const HEADER: (&str, &str) = ("theme keys of ", ". Do not edit");

pub(crate) fn output(root: &Path, ide_home: Option<&Path>) -> Result<Output> {
    let cache = cache::Cache::of_user()?;
    let ide_home = ide_home
        .map(Path::to_path_buf)
        .or_else(|| environment_ide().map(PathBuf::from));
    let keys = if let Some(ide_home) = ide_home {
        ide::load(&ide_home, &cache)?
    } else {
        let build = output::generated_build(root, OUTPUT_FILE, HEADER);
        let cached = build.as_deref().and_then(|build| cache.load(build));
        cached.ok_or(Error::NoCachedKeys {
            build,
            variable: IDE_HOME_VARIABLE,
        })?
    };
    Ok(Output {
        path: OUTPUT_FILE,
        text: render::theme_keys(&keys)?,
    })
}
