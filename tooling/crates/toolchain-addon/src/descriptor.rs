//! The plugin descriptor: `plugin.xml`, split mode, other plugins' points, and a development run's
//! split.

use napi::Result;
use napi_derive::napi;
use toolchain::descriptor;

use crate::answer::answer;

/// What the descriptor is rendered from, to the text of `META-INF/plugin.xml`.
#[napi]
pub fn render_plugin_xml(input: String) -> Result<String> {
    answer(descriptor::render_plugin_xml_json(&input))
}

/// `{ pluginId, pluginXml, hostPackage }` to `{ pluginXml, files, properties }`.
#[napi]
pub fn split_mode(input: String) -> Result<String> {
    answer(descriptor::split_mode_json(&input))
}

/// `{ pluginXml, facts, isOptional?, contract }` to `{ pluginXml, contributions }`.
#[napi]
pub fn split_for_development(input: String) -> Result<String> {
    answer(descriptor::split_for_development_json(&input))
}

/// `{ pluginXml }` to the points and topics a split of it looks up.
#[napi]
pub fn descriptor_names(input: String) -> Result<String> {
    answer(descriptor::descriptor_names_json(&input))
}

/// What a development run writes instead of a build's descriptors.
#[napi]
pub fn development_descriptor(input: String) -> Result<String> {
    answer(descriptor::development_descriptor_json(&input))
}

/// `{ extensions, required }` to `{ lines, descriptors }`.
#[napi]
pub fn plan_point_descriptors(input: String) -> Result<String> {
    answer(descriptor::plan_point_descriptors_json(&input))
}

/// `{ pluginXml, descriptors }` to the descriptor that names each.
#[napi]
pub fn with_point_dependencies(input: String) -> Result<String> {
    answer(descriptor::with_point_dependencies_json(&input))
}

/// `{ pluginXml, plugins, contract }` to the development jar's descriptor.
#[napi]
pub fn with_optional_dependencies(input: String) -> Result<String> {
    answer(descriptor::with_optional_dependencies_json(&input))
}

/// `{ files }` to a digest of each resource among them.
#[napi]
pub fn resource_digests(input: String) -> Result<String> {
    answer(descriptor::resource_digests_json(&input))
}

/// `{ text }` to its first element and the elements inside it.
#[napi]
pub fn descriptor_root(input: String) -> Result<String> {
    answer(descriptor::descriptor_root_json(&input))
}
