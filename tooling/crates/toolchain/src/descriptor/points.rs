//! Extensions of points that other bundled plugins declare: each plugin's registrations live in a
//! descriptor of their own behind an optional dependency, so the plugin still installs where that
//! one is missing.

use std::collections::BTreeSet;

use indexmap::IndexMap;
use rayon::prelude::*;
use serde::{Deserialize, Serialize};

use crate::descriptor::contribution::{Contribution, Facts};
use crate::descriptor::jar::HostContract;
use crate::descriptor::split::split_for_development;
use crate::javascript::text::escape_xml;
use crate::manifest::HostPlace;

/// Registrations outside the platform's namespace.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct PointExtension {
    /// The bundled plugin that declares the point, which they register behind; none for the
    /// platform's own.
    #[serde(default)]
    plugin: Option<String>,
    /// The `defaultExtensionNs` of the block.
    namespace: String,
    /// Children of that block.
    xml: Vec<String>,
}

/// The descriptor one bundled plugin's registrations live in.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct PointDescriptor {
    pub(super) plugin: String,
    /// Where it goes in the host project.
    pub(super) to: String,
    pub(super) text: String,
}

const DESCRIPTOR_PREFIX: &str = "intellij-svelte-points-";
const INDENT: &str = "  ";

fn descriptor_name(plugin: &str) -> String {
    format!("{DESCRIPTOR_PREFIX}{plugin}.xml")
}

/// One `<extensions>` block for each namespace, in the order the namespaces first appear.
fn extension_blocks<'a>(extensions: impl Iterator<Item = &'a PointExtension>) -> Vec<String> {
    let mut grouped: IndexMap<&str, Vec<&str>> = IndexMap::new();
    for extension in extensions {
        grouped
            .entry(&extension.namespace)
            .or_default()
            .extend(extension.xml.iter().map(String::as_str));
    }
    grouped
        .into_iter()
        .flat_map(|(namespace, lines)| {
            let namespace = escape_xml(namespace);
            let open = format!("<extensions defaultExtensionNs=\"{namespace}\">");
            std::iter::once(open)
                .chain(lines.into_iter().map(|line| format!("{INDENT}{line}")))
                .chain(std::iter::once("</extensions>".to_owned()))
        })
        .collect()
}

/// What `plugin.xml` holds itself, and the descriptors beside it.
#[derive(Debug, Serialize)]
pub(super) struct PointPlan {
    lines: Vec<String>,
    descriptors: Vec<PointDescriptor>,
}

/// Sorts extensions into what `plugin.xml` holds itself (the platform's, and a plugin's that is
/// already required) and one descriptor for each other bundled plugin, in the order of their ids.
pub(super) fn plan_point_descriptors(
    extensions: &[PointExtension],
    required: &[String],
) -> PointPlan {
    let is_inline = |extension: &PointExtension| {
        extension
            .plugin
            .as_ref()
            .is_none_or(|plugin| required.contains(plugin))
    };
    let plugins: BTreeSet<&String> = extensions
        .iter()
        .filter(|extension| !is_inline(extension))
        .filter_map(|extension| extension.plugin.as_ref())
        .collect();
    let descriptors = plugins
        .into_iter()
        .map(|plugin| {
            let own = extensions
                .iter()
                .filter(|extension| extension.plugin.as_ref() == Some(plugin));
            let body: Vec<String> = extension_blocks(own)
                .iter()
                .map(|line| format!("{INDENT}{line}\n"))
                .collect();
            let folder = HostPlace::Resources.path();
            PointDescriptor {
                plugin: plugin.clone(),
                to: format!("{folder}/META-INF/{}", descriptor_name(plugin)),
                text: format!("<idea-plugin>\n{}</idea-plugin>\n", body.concat()),
            }
        })
        .collect();
    PointPlan {
        lines: extension_blocks(extensions.iter().filter(|extension| is_inline(extension))),
        descriptors,
    }
}

/// Adds the optional dependency that names each descriptor.
pub(super) fn with_point_dependencies(plugin_xml: &str, descriptors: &[PointDescriptor]) -> String {
    let lines: Vec<String> = descriptors
        .iter()
        .map(|PointDescriptor { plugin, .. }| {
            let file = escape_xml(&descriptor_name(plugin));
            let id = escape_xml(plugin);
            format!("  <depends optional=\"true\" config-file=\"{file}\">{id}</depends>\n")
        })
        .collect();
    let mut text = plugin_xml.to_owned();
    if let Some(close) = text.rfind("</idea-plugin>") {
        text.insert_str(close, &lines.concat());
    }
    text
}

/// A development run's descriptors of other plugins.
pub(super) struct SplitPoints {
    /// The descriptors the jar keeps.
    pub(super) kept: Vec<PointDescriptor>,
    /// Every contribution the host registers.
    pub(super) contributions: Vec<Contribution>,
}

/// The host registers the extensions of a development run's descriptors of other plugins itself, so
/// the jar's descriptor is the same with and without them. One stays only for a point that is not
/// dynamic, which the IDE reads as it starts.
pub(super) fn split_point_descriptors(
    descriptors: &[PointDescriptor],
    facts: &Facts,
    contract: &HostContract,
) -> SplitPoints {
    let mut kept = Vec::new();
    let mut contributions = Vec::new();
    let splits: Vec<_> = descriptors
        .par_iter()
        .map(|descriptor| {
            let mut split = split_for_development(&descriptor.text, facts, contract);
            split.mark_optional();
            (descriptor, split)
        })
        .collect();
    for (descriptor, mut split) in splits {
        if split.contributions.iter().any(|one| one.is_static) {
            kept.push(PointDescriptor {
                text: split.plugin_xml,
                ..descriptor.clone()
            });
        }
        contributions.append(&mut split.contributions);
    }
    SplitPoints {
        kept,
        contributions,
    }
}
