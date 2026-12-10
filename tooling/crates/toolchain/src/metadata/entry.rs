//! The JSON entry functions `src/metadata` calls through the addon.

use std::path::Path;

use crate::error::{from_json, to_json, Result};
use crate::metadata::cache::{ide_build, read_model, ModelCache};
use crate::metadata::census::render_census;

/// An IDE folder (a JSON string) to its build number.
pub fn ide_build_json(input: &str) -> Result<String> {
    let ide_home: String = from_json(input)?;
    to_json(&ide_build(Path::new(&ide_home))?)
}

/// A build number (a JSON string) to where its model is kept.
pub fn cached_model_path_json(input: &str) -> Result<String> {
    let build: String = from_json(input)?;
    let path = ModelCache::of_user()?.model_path(&build);
    to_json(&path.to_string_lossy())
}

/// An IDE folder (a JSON string) to the Gradle properties that read it into the cache.
pub fn model_dump_json(input: &str) -> Result<String> {
    let ide_home: String = from_json(input)?;
    to_json(&ModelCache::of_user()?.dump(Path::new(&ide_home), false)?)
}

/// The path of a `model.json` (a JSON string) to its census.
pub fn model_census_json(input: &str) -> Result<String> {
    let file: String = from_json(input)?;
    to_json(&render_census(&read_model(Path::new(&file))?))
}
