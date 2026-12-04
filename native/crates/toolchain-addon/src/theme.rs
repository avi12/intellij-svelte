//! The themes of one build.

use napi::Result;
use napi_derive::napi;
use theme_engine::entry;

use crate::answer::answer;

/// An array of `{ theme, source?, entrypointName, pluginId, vendor, file }`, one per theme file, to
/// the built themes of each.
#[napi]
pub fn build_themes(input: String) -> Result<String> {
    answer(entry::build_themes_json(&input))
}
