//! What a development run writes instead of a build's descriptors: the jar's, and the contributions
//! the host registers.

use std::fs;
use std::io::ErrorKind;
use std::path::Path;

use indexmap::{IndexMap, IndexSet};
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::descriptor::contribution::{Contribution, Facts, Point, Topic};
use crate::descriptor::jar::{
    dependencies_of, identity_of, with_optional_dependencies, with_optional_plugins, HostContract,
};
use crate::descriptor::points::{
    split_point_descriptors, with_point_dependencies, PointDescriptor,
};
use crate::descriptor::resources::{hex, read_error, resource_digests};
use crate::descriptor::split::split_for_development;
use crate::error::Result;
use crate::manifest::{HostPlace, PlannedFile};

/// What a development run needs to know about the plugin's own Java code.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct UserCode {
    /// The elements of `java/plugin.xml`.
    elements: Vec<String>,
    plugin_id: String,
    host_directory: String,
    /// The ids of `declarative.depends`.
    dependencies: Vec<String>,
}

/// A listener interface and its topic.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct ListenerTopic {
    listener_interface: String,
    #[serde(flatten)]
    topic: Topic,
}

/// The input of [`development_descriptor`].
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct Input {
    /// The descriptor a build writes.
    plugin_xml: String,
    /// The files `declarative` adds, an optional dependency's descriptor among them.
    declared_files: Vec<PlannedFile>,
    /// The resources the entrypoints write (a theme's JSON), which an extension names like a
    /// declared one.
    entrypoint_files: Vec<PlannedFile>,
    point_descriptors: Vec<PointDescriptor>,
    /// `java/plugin.xml` and the plugins the code compiles against.
    #[serde(default)]
    user_code: Option<UserCode>,
    /// `declarative.resourceBundle`.
    #[serde(default)]
    plugin_bundle: Option<String>,
    /// The extension points of the IDE's model.
    points: Vec<Point>,
    /// The listener topics of the IDE's model.
    topics: Vec<ListenerTopic>,
    contract: HostContract,
}

/// A development run's descriptors.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Development {
    /// The jar's descriptor.
    plugin_xml: String,
    /// The declared files, the optional descriptors among them split the same way.
    declared_files: Vec<PlannedFile>,
    /// The text of the file the host reads its contributions from.
    contributions_text: String,
}

/// The file the host reads its contributions from.
#[derive(Serialize)]
struct ContributionsFile<'a> {
    identity: IndexMap<&'static str, String>,
    links: IndexSet<&'a str>,
    contributions: &'a [Contribution],
}

/// Changes whenever the code does: the built jars are named by their content.
fn stamp_of(host_directory: &str, contract: &HostContract) -> Result<String> {
    let list = Path::new(host_directory).join(&contract.user_class_path_file);
    let bytes = match fs::read(&list) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == ErrorKind::NotFound => Vec::new(),
        Err(error) => return Err(read_error(&list, &error)),
    };
    let text = String::from_utf8_lossy(&bytes);
    Ok(hex(&Sha256::digest(text.as_bytes())))
}

/// The elements of `java/plugin.xml` as contributions the host registers, each stamped with the code
/// it names; none is left to the jar.
fn user_contributions(
    user_code: &UserCode,
    facts: &Facts,
    contract: &HostContract,
) -> Result<Vec<Contribution>> {
    if user_code.elements.is_empty() {
        return Ok(Vec::new());
    }

    let user_stamp = stamp_of(&user_code.host_directory, contract)?;
    let plugin_xml = format!(
        "<idea-plugin>\n<id>{}</id>\n{}\n</idea-plugin>\n",
        user_code.plugin_id,
        user_code.elements.join("\n")
    );
    let mut contributions = split_for_development(&plugin_xml, facts, contract).contributions;
    for contribution in &mut contributions {
        contribution.is_static = false;
        contribution.user_stamp = Some(user_stamp.clone());
    }
    Ok(contributions)
}

/// A descriptor an optional dependency names (`config-file`), which `declarative.depends` writes
/// beside `plugin.xml`.
fn is_optional_descriptor(to: &str) -> bool {
    let is_in_descriptors = to
        .strip_prefix(HostPlace::Resources.path())
        .is_some_and(|rest| rest.starts_with("/META-INF/"));
    is_in_descriptors
        && Path::new(to)
            .extension()
            .is_some_and(|extension| extension == "xml")
}

/// Splits each optional dependency's descriptor among `files`, adding what it holds to
/// `contributions`.
fn split_optional_descriptors(
    files: Vec<PlannedFile>,
    facts: &Facts,
    contract: &HostContract,
    contributions: &mut Vec<Contribution>,
) -> Vec<PlannedFile> {
    let split: Vec<(PlannedFile, Vec<Contribution>)> = files
        .into_par_iter()
        .map(|file| match file {
            PlannedFile::Text { to, text } if is_optional_descriptor(&to) => {
                let mut split = split_for_development(&text, facts, contract);
                split.mark_optional();
                let file = PlannedFile::Text {
                    to,
                    text: split.plugin_xml,
                };
                (file, split.contributions)
            }
            other => (other, Vec::new()),
        })
        .collect();
    split
        .into_iter()
        .map(|(file, mut held)| {
            contributions.append(&mut held);
            file
        })
        .collect()
}

/// A development run's descriptors: the parts the jar keeps, and the contributions the host
/// registers itself, so an edit of one applies to the running IDE. The jar depends only on what the
/// plugin uses: a dependency on a plugin that gains modules when another loads would make the IDE
/// unload this one. What is added later the host links as it applies (`links`).
pub(super) fn development_descriptor(input: Input) -> Result<Development> {
    let contract = &input.contract;
    let files = input.declared_files.iter().chain(&input.entrypoint_files);
    let facts = Facts {
        resources: resource_digests(files)?,
        plugin_bundle: input.plugin_bundle,
        points: input
            .points
            .into_iter()
            .map(|point| (point.name.clone(), point))
            .collect(),
        topics: input
            .topics
            .into_iter()
            .map(|one| (one.listener_interface, one.topic))
            .collect(),
    };
    let main = split_for_development(&input.plugin_xml, &facts, contract);
    let mut contributions = main.contributions;
    let mut declared_files =
        split_optional_descriptors(input.declared_files, &facts, contract, &mut contributions);
    let mut points = split_point_descriptors(&input.point_descriptors, &facts, contract);
    contributions.append(&mut points.contributions);
    let mut dependencies: &[String] = &[];
    if let Some(user_code) = &input.user_code {
        contributions.append(&mut user_contributions(user_code, &facts, contract)?);
        dependencies = &user_code.dependencies;
    }

    let own = with_optional_plugins(main.plugin_xml, dependencies, contract);
    let used = contributions.iter().filter_map(|contribution| {
        let point = facts.points.get(contribution.point.as_deref()?)?;
        Some(point.declaring_plugin.as_str())
    });
    let with_points = with_point_dependencies(&own, &points.kept);
    let jar_xml = with_optional_dependencies(&with_points, used, contract)?;
    let listed = ContributionsFile {
        identity: identity_of(&input.plugin_xml),
        links: dependencies_of(&jar_xml, contract),
        contributions: &contributions,
    };
    let contributions_text = format!("{}\n", serde_json::to_string_pretty(&listed)?);
    declared_files.extend(
        points
            .kept
            .into_iter()
            .map(|PointDescriptor { to, text, .. }| PlannedFile::Text { to, text }),
    );
    Ok(Development {
        plugin_xml: jar_xml,
        declared_files,
        contributions_text,
    })
}
