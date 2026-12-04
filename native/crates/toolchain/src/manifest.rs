//! The code-free part of `plugin.xml`: `declarative` checked and rendered, and `resources` planned
//! as copies into the plugin's resources. A port of the pure parts of `src/manifest`, the generated
//! extension point tables read as data.

mod check;
mod declarative;
mod files;
mod plan;
mod points;
mod render;
mod resources;
mod xml;

use serde::Deserialize;

pub use check::check_declarative;
pub use declarative::{
    Declarative, Dependency, Extension, ExtensionOs, ExtensionPoint, ExtensionPointArea,
    Extensions, Listener, ProductDescriptor, Resource, WithClause,
};
pub use files::{HostPlace, PlannedFile};
pub use plan::{plan_declared, Declared, LanguagesPlan, PlanOptions};
pub use render::{render_declarative, Rendered, RootAttributes};
pub use resources::plan_resources;

use crate::error::{from_json, to_json, Result};

/// `declarativeSchema.parse(declarative)` → the checked `declarative`.
pub fn parse_declarative_json(input: &str) -> Result<String> {
    to_json(&check_declarative(from_json(input)?)?)
}

/// `renderDeclarative(declarative)` → `{ rootAttributes, lines, files }`; the input is checked first.
pub fn render_declarative_json(input: &str) -> Result<String> {
    to_json(&render_declarative(&check_declarative(from_json(input)?)?)?)
}

/// The input of [`plan_resources_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ResourcesInput {
    resources: Vec<Resource>,
    root: String,
}

/// `planResources({ resources, root })` → the copies.
pub fn plan_resources_json(input: &str) -> Result<String> {
    let ResourcesInput { resources, root } = from_json(input)?;
    to_json(&plan_resources(&resources, &root)?)
}

/// The input of [`plan_declared_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct DeclaredInput {
    #[serde(default)]
    declarative: Declarative,
    #[serde(default)]
    resources: Vec<Resource>,
    root: String,
    #[serde(default)]
    languages: LanguagesPlan,
}

/// `planDeclared({ declarative, resources, root, languages })` → `{ rootAttributes, lines, files,
/// bundledPlugins }`, `languages` being what `planLanguages` planned.
pub fn plan_declared_json(input: &str) -> Result<String> {
    let DeclaredInput {
        declarative,
        resources,
        root,
        languages,
    } = from_json(input)?;
    let declarative = check_declarative(declarative)?;
    let options = PlanOptions {
        declarative: &declarative,
        resources: &resources,
        root: &root,
    };
    to_json(&plan_declared(options, languages)?)
}
