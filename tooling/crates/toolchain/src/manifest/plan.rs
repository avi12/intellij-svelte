//! `planDeclared`: the code-free part of a plugin planned, nothing written yet, so a mistake in the
//! config stops the build before it touches the host project.

use std::collections::HashSet;

use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};
use crate::manifest::declarative::{Declarative, ExtensionPoint, Resource};
use crate::manifest::files::PlannedFile;
use crate::manifest::render::{render_declarative, RootAttributes};
use crate::manifest::resources::plan_resources;

/// What the config's `languages` add, planned by the caller (`planLanguages`).
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct LanguagesPlan {
    /// Extra children of `<idea-plugin>`.
    #[serde(default)]
    pub lines: Vec<String>,
    /// Files of the host project.
    #[serde(default)]
    pub files: Vec<PlannedFile>,
    /// Ids of bundled plugins the generated classes need at compile time.
    #[serde(default)]
    pub bundled_plugins: Vec<String>,
}

/// What the config's `declarative`, `resources` and `languages` add to a build.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Declared {
    /// Attributes of `<idea-plugin>` itself.
    pub root_attributes: RootAttributes,
    /// Extra children of `<idea-plugin>`, already rendered.
    pub lines: Vec<String>,
    /// Files of the host project: copied resources, descriptors, the languages' files.
    pub files: Vec<PlannedFile>,
    /// Ids of bundled plugins the generated classes need at compile time.
    pub bundled_plugins: Vec<String>,
}

/// `declarative` with the extension points the entrypoints declare beside its own, so one step
/// checks and renders them all.
pub(super) fn with_entrypoint_points(
    mut declarative: Declarative,
    added: Vec<ExtensionPoint>,
) -> Result<Declarative> {
    if added.is_empty() {
        return Ok(declarative);
    }

    let written = declarative.extension_points.get_or_insert_default();
    let names: HashSet<&str> = written.iter().map(|point| point.name.as_str()).collect();
    if let Some(clash) = added
        .iter()
        .find(|point| names.contains(point.name.as_str()))
    {
        return Err(Error::Build(format!(
            "the extension point \"{}\" is both a .point.ts entrypoint and in              declarative.extensionPoints: remove it from the config",
            clash.name
        )));
    }

    written.extend(added);
    Ok(declarative)
}

/// What [`plan_declared`] plans from.
#[derive(Debug, Clone, Copy)]
pub struct PlanOptions<'input> {
    /// The checked `declarative` of the config.
    pub declarative: &'input Declarative,
    /// The checked `resources` of the config.
    pub resources: &'input [Resource],
    /// The project folder the resources' paths are relative to.
    pub root: &'input str,
}

/// `planDeclared`: what to add to the descriptor and which files to write, the languages' part
/// planned by the caller.
pub fn plan_declared(options: PlanOptions<'_>, languages: LanguagesPlan) -> Result<Declared> {
    let rendered = render_declarative(options.declarative)?;
    let resources = plan_resources(options.resources, options.root)?;
    let mut lines = rendered.lines;
    lines.extend(languages.lines);
    let mut files = resources;
    files.extend(rendered.files);
    files.extend(languages.files);
    Ok(Declared {
        root_attributes: rendered.root_attributes,
        lines,
        files,
        bundled_plugins: languages.bundled_plugins,
    })
}
