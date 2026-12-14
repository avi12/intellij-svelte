//! What a development run changes in the descriptor the jar keeps, and what it reads from it.

use std::collections::BTreeSet;
use std::sync::LazyLock;

use indexmap::{IndexMap, IndexSet};
use regex::{Captures, Regex};
use serde::Deserialize;

use crate::descriptor::spans::{group, matches, Pattern};
use crate::error::{Error, Result};

/// The names the host and the build agree on (`src/pipeline/host/host-contract.ts`).
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct HostContract {
    /// The empty descriptor every optional dependency the build adds names.
    pub(super) optional_descriptor: String,
    /// What a development run always depends on optionally, as an entrypoint may need it from one
    /// edit to the next.
    pub(super) optional_modules: Vec<String>,
    /// The content modules the host's classes extend: a development run's loader sees them from the
    /// start, so a class of the host that arrives while the IDE runs can be defined.
    #[serde(default)]
    pub(super) content_modules: Vec<String>,
    /// The platform itself, which every plugin sees.
    pub(super) platform_plugin: String,
    /// The host's class that opens a development run's first surface.
    pub(super) surface_opener_class: String,
    /// The file that lists the jars of the plugin's own Java code, inside the host project.
    pub(super) user_class_path_file: String,
}

/// A development run is never sold: leaving the element out keeps an edit of it from changing the
/// jar's descriptor.
static PRODUCT_DESCRIPTOR_LINE: Pattern =
    LazyLock::new(|| Regex::new(r"(?m)^[ \t]*<product-descriptor(?-u:\b)[^>]*/>\r?\n").ok());
static DEPENDS: Pattern =
    LazyLock::new(|| Regex::new(r"<depends(?-u:\b)[^>]*>([^<]*)</depends>").ok());
static IDENTITY_TAG: Pattern =
    LazyLock::new(|| Regex::new("<name>([^<]*)</name>|<version>([^<]*)</version>").ok());
static ENTITY: Pattern = LazyLock::new(|| Regex::new("&(amp|lt|gt|quot|apos);").ok());

/// The plugins a descriptor depends on, the platform itself aside.
pub(super) fn dependencies_of<'text>(
    plugin_xml: &'text str,
    contract: &HostContract,
) -> IndexSet<&'text str> {
    matches(&DEPENDS, plugin_xml)
        .map(|found| group(&found, 1).trim())
        .filter(|id| *id != contract.platform_plugin)
        .collect()
}

/// A dependency line the build wrote: a plain one, or an optional one on the empty descriptor, never
/// the config's.
fn own_depends_line(contract: &HostContract) -> Result<Regex> {
    let optional = regex::escape(&contract.optional_descriptor);
    let attributes = format!(r#"(?: optional="true" config-file="{optional}")?"#);
    let pattern = format!(r"(?m)^[ \t]*<depends{attributes}>([^<]*)</depends>\r?\n");
    Regex::new(&pattern).map_err(|error| Error::Build(error.to_string()))
}

/// Adds an optional dependency on each plugin the descriptor does not depend on yet, all through one
/// empty descriptor: a development run then sees their classes from the start, so a dependency added
/// while the IDE runs needs no new link between class loaders.
pub(super) fn with_optional_dependencies<'a>(
    plugin_xml: &str,
    plugins: impl Iterator<Item = &'a str>,
    contract: &'a HostContract,
) -> Result<String> {
    let always = || contract.optional_modules.iter().map(String::as_str);
    let unsold = PRODUCT_DESCRIPTOR_LINE.as_ref().map_or_else(
        || plugin_xml.into(),
        |line| line.replace_all(plugin_xml, ""),
    );
    let mut own = own_depends_line(contract)?
        .replace_all(&unsold, |found: &Captures<'_>| {
            let id = group(found, 1).trim();
            let is_always = always().any(|module| module == id);
            let kept = if is_always { "" } else { group(found, 0) };
            kept.to_owned()
        })
        .into_owned();
    let declared = dependencies_of(&own, contract);
    let wanted: BTreeSet<&str> = plugins.chain(always()).collect();
    let optional = &contract.optional_descriptor;
    let added: Vec<String> = wanted
        .into_iter()
        .filter(|id| *id != contract.platform_plugin && !declared.contains(id))
        .map(|id| {
            format!("  <depends optional=\"true\" config-file=\"{optional}\">{id}</depends>\n")
        })
        .collect();
    if let Some(close) = own.rfind("</idea-plugin>") {
        own.insert_str(close, &added.concat());
    }
    Ok(with_content_modules(own, &contract.content_modules))
}

/// Opens the block of a descriptor's module dependencies.
const DEPENDENCIES_OPEN: &str = "<dependencies>";

/// Adds a dependency on each content module the descriptor does not name yet, right after its
/// `<dependencies>` or in one of its own.
fn with_content_modules(mut own: String, modules: &[String]) -> String {
    let added: String = modules
        .iter()
        .filter(|module| !own.contains(&format!("<module name=\"{module}\"")))
        .map(|module| format!("    <module name=\"{module}\"/>\n"))
        .collect::<Vec<_>>()
        .concat();
    if added.is_empty() {
        return own;
    }
    if let Some(open) = own.find(DEPENDENCIES_OPEN) {
        own.insert_str(
            open + DEPENDENCIES_OPEN.len(),
            &format!("\n{}", added.trim_end()),
        );
        return own;
    }
    if let Some(close) = own.rfind("</idea-plugin>") {
        own.insert_str(
            close,
            &format!("  <dependencies>\n{added}  </dependencies>\n"),
        );
    }
    own
}

/// Makes each required dependency on a plugin optional, so the plugin loads into a running IDE that
/// does not have it yet: the host then loads it (`host/.../dev/register/UserCode.kt`).
pub(super) fn with_optional_plugins(
    plugin_xml: String,
    plugins: &[String],
    contract: &HostContract,
) -> String {
    let optional = &contract.optional_descriptor;
    plugins
        .iter()
        .filter(|plugin| !plugin.starts_with("com.intellij.modules."))
        .fold(plugin_xml, |text, id| {
            text.replacen(
                &format!("<depends>{id}</depends>"),
                &format!("<depends optional=\"true\" config-file=\"{optional}\">{id}</depends>"),
                1,
            )
        })
}

fn unescaped(text: &str) -> String {
    let Some(entity) = ENTITY.as_ref() else {
        return text.to_owned();
    };
    entity
        .replace_all(text, |found: &Captures<'_>| match group(found, 1) {
            "amp" => "&",
            "lt" => "<",
            "gt" => ">",
            "quot" => "\"",
            _ => "'",
        })
        .into_owned()
}

/// The plugin's name and version as its descriptor declares them, in the order it does, so a
/// development run can show an edit of either in the running IDE
/// (`host/.../dev/internal/InternalIdentity.kt`).
pub(super) fn identity_of(plugin_xml: &str) -> IndexMap<&'static str, String> {
    let mut identity = IndexMap::new();
    for found in matches(&IDENTITY_TAG, plugin_xml) {
        let (key, text) = match found.get(1) {
            Some(name) => ("name", name.as_str()),
            None => ("version", group(&found, 2)),
        };
        identity
            .entry(key)
            .or_insert_with(|| unescaped(text).trim().to_owned());
    }
    identity
}

#[cfg(test)]
mod content_module_tests {
    use crate::descriptor::jar::with_content_modules;

    #[test]
    fn a_content_module_the_descriptor_lacks_is_added_once() {
        let modules = ["intellij.a".to_owned(), "intellij.b".to_owned()];
        let bare = with_content_modules("<idea-plugin>\n</idea-plugin>".to_owned(), &modules);
        assert_eq!(
            bare,
            "<idea-plugin>\n  <dependencies>\n    <module name=\"intellij.a\"/>\n    <module name=\"intellij.b\"/>\n  </dependencies>\n</idea-plugin>"
        );
        let declared = "<idea-plugin>\n  <dependencies>\n    <module name=\"intellij.a\"/>\n  </dependencies>\n</idea-plugin>";
        let added = with_content_modules(declared.to_owned(), &modules);
        assert_eq!(added.matches("intellij.a").count(), 1, "{added}");
        assert!(
            added.contains("<dependencies>\n    <module name=\"intellij.b\"/>\n"),
            "{added}"
        );
        assert_eq!(with_content_modules(added.clone(), &modules), added);
    }
}
