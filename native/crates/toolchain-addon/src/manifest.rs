//! The code-free part of `plugin.xml`.

use napi::Result;
use napi_derive::napi;
use toolchain::manifest;

use crate::answer::answer;

/// `declarative` to `{ rootAttributes, lines, files }`.
#[napi]
pub fn render_declarative(input: String) -> Result<String> {
    answer(manifest::render_declarative_json(&input))
}

/// `{ resources, root }` to the copies.
#[napi]
pub fn plan_resources(input: String) -> Result<String> {
    answer(manifest::plan_resources_json(&input))
}

/// `{ declarative, resources, root, languages }` to everything the build adds.
#[napi]
pub fn plan_declared(input: String) -> Result<String> {
    answer(manifest::plan_declared_json(&input))
}
