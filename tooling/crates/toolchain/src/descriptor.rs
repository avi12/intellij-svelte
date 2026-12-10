//! The plugin descriptor's own build steps: `plugin.xml` itself, what split mode adds to it, the
//! registrations of other bundled plugins' points, and the split of a development run's descriptor
//! into what the jar keeps and what the host registers itself
//! (`host/.../dev/contributions/DevContributions.kt`).

mod contribution;
mod development;
mod jar;
mod plugin_xml;
mod points;
mod resources;
mod spans;
mod split;
mod split_mode;

use serde::{Deserialize, Serialize};

use crate::error::{from_json, to_json, Result};
use crate::manifest::PlannedFile;
use contribution::Facts;
use jar::HostContract;
use points::{PointDescriptor, PointExtension};

/// `{ manifest, version, stickyGroupId, extensions, actions, dependencies, rootAttributes?, lines,
/// contract }` → the text of `META-INF/plugin.xml`.
pub fn render_plugin_xml_json(input: &str) -> Result<String> {
    to_json(&plugin_xml::render_plugin_xml(&from_json(input)?))
}

/// `{ pluginId, pluginXml, hostPackage }` → `{ pluginXml, files, properties }`.
pub fn split_mode_json(input: &str) -> Result<String> {
    to_json(&split_mode::split_mode(from_json(input)?)?)
}

/// The input of [`split_for_development_json`].
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct SplitInput {
    plugin_xml: String,
    facts: Facts,
    #[serde(default)]
    is_optional: bool,
    contract: HostContract,
}

/// `{ pluginXml, facts, isOptional?, contract }` → `{ pluginXml, contributions }`.
pub fn split_for_development_json(input: &str) -> Result<String> {
    let SplitInput {
        plugin_xml,
        facts,
        is_optional,
        contract,
    } = from_json(input)?;
    let mut split = split::split_for_development(&plugin_xml, &facts, &contract);
    if is_optional {
        split.mark_optional();
    }
    to_json(&split)
}

/// The input of [`descriptor_names_json`].
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct NamesInput {
    plugin_xml: String,
}

/// `{ pluginXml }` → `{ points, topics }`: what a split of it looks up in the IDE's model.
pub fn descriptor_names_json(input: &str) -> Result<String> {
    let NamesInput { plugin_xml } = from_json(input)?;
    to_json(&split::names_of(&plugin_xml))
}

/// `{ pluginXml, declaredFiles, entrypointFiles, pointDescriptors, userCode?, pluginBundle?,
/// points, topics, contract }` → `{ pluginXml, declaredFiles, contributionsText }`.
pub fn development_descriptor_json(input: &str) -> Result<String> {
    to_json(&development::development_descriptor(from_json(input)?)?)
}

/// The input of [`plan_point_descriptors_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct PlanInput {
    extensions: Vec<PointExtension>,
    required: Vec<String>,
}

/// `{ extensions, required }` → `{ lines, descriptors }`.
pub fn plan_point_descriptors_json(input: &str) -> Result<String> {
    let PlanInput {
        extensions,
        required,
    } = from_json(input)?;
    to_json(&points::plan_point_descriptors(&extensions, &required))
}

/// The input of [`with_point_dependencies_json`].
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct PointDependenciesInput {
    plugin_xml: String,
    descriptors: Vec<PointDescriptor>,
}

/// `{ pluginXml, descriptors }` → the descriptor with an optional dependency naming each.
pub fn with_point_dependencies_json(input: &str) -> Result<String> {
    let PointDependenciesInput {
        plugin_xml,
        descriptors,
    } = from_json(input)?;
    to_json(&points::with_point_dependencies(&plugin_xml, &descriptors))
}

/// The input of [`with_optional_dependencies_json`].
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OptionalDependenciesInput {
    plugin_xml: String,
    plugins: Vec<String>,
    contract: HostContract,
}

/// `{ pluginXml, plugins, contract }` → the development jar's descriptor with its optional
/// dependencies.
pub fn with_optional_dependencies_json(input: &str) -> Result<String> {
    let OptionalDependenciesInput {
        plugin_xml,
        plugins,
        contract,
    } = from_json(input)?;
    let plugins = plugins.iter().map(String::as_str);
    to_json(&jar::with_optional_dependencies(
        &plugin_xml,
        plugins,
        &contract,
    )?)
}

/// The input of [`resource_digests_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct DigestsInput {
    files: Vec<PlannedFile>,
}

/// `{ files }` → a digest of each resource's content, by its path inside the resources.
pub fn resource_digests_json(input: &str) -> Result<String> {
    let DigestsInput { files } = from_json(input)?;
    to_json(&resources::resource_digests(&files)?)
}

/// The input of [`descriptor_root_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RootInput {
    text: String,
}

/// An element and the elements directly inside it.
#[derive(Serialize)]
struct Root<'text> {
    name: &'text str,
    children: Vec<Child<'text>>,
}

/// An element as it is written.
#[derive(Serialize)]
struct Child<'text> {
    name: &'text str,
    xml: &'text str,
}

/// `{ text }` → `{ name, children: [{ name, xml }] }` of its first element, or `null`.
pub fn descriptor_root_json(input: &str) -> Result<String> {
    let RootInput { text } = from_json(input)?;
    let root = spans::root_of(&text).map(|root| Root {
        name: root.name,
        children: spans::children_of(&text, root.body_start, root.body_end)
            .into_iter()
            .map(|child| Child {
                name: child.name,
                xml: child.xml(&text),
            })
            .collect(),
    });
    to_json(&root)
}
