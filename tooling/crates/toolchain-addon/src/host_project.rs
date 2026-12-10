//! The host project of a plugin, written from the Kotlin host the package ships.

use napi::Result;
use napi_derive::napi;
use toolchain::host_project;

use crate::answer::answer;

/// `{ template, hostDirectory, pluginId, pluginXml, properties, root, files, contract }` written as
/// a host project.
#[napi]
pub fn write_host_project(input: String) -> Result<String> {
    answer(host_project::write_host_project_json(&input))
}

/// `{ hostDirectory, pluginId, hostPackage, userCodeFolder }` moved into the plugin's package.
#[napi]
pub fn namespace_host(input: String) -> Result<String> {
    answer(host_project::namespace_host_json(&input))
}

/// `{ template, hostDirectory, isBuildOnly }` copied.
#[napi]
pub fn copy_host_template(input: String) -> Result<String> {
    answer(host_project::copy_host_template_json(&input))
}

/// The host project and the names of its properties to the properties of a development run.
#[napi]
pub fn development_properties(input: String) -> Result<String> {
    answer(host_project::development_properties_json(&input))
}
