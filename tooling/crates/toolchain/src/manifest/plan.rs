//! `planDeclared`: the code-free part of a plugin planned, nothing written yet, so a mistake in the
//! config stops the build before it touches the host project.

use serde::{Deserialize, Serialize};

use crate::error::Result;
use crate::manifest::declarative::{Declarative, Resource};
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
