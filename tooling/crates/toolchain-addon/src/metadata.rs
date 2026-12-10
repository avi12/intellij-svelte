//! Where the metadata model of an IDE build is, what dumps it, and its census.

use napi::Result;
use napi_derive::napi;
use toolchain::metadata;

use crate::answer::answer;

/// An IDE folder to its build number.
#[napi]
pub fn ide_build(input: String) -> Result<String> {
    answer(metadata::ide_build_json(&input))
}

/// A build number to where its model is cached.
#[napi]
pub fn cached_model_path(input: String) -> Result<String> {
    answer(metadata::cached_model_path_json(&input))
}

/// An IDE folder to the Gradle properties that dump its model into the cache.
#[napi]
pub fn model_dump(input: String) -> Result<String> {
    answer(metadata::model_dump_json(&input))
}

/// The path of a `model.json` to its census.
#[napi]
pub fn model_census(input: String) -> Result<String> {
    answer(metadata::model_census_json(&input))
}
