//! `renderDeclarative`: `declarative` turned into the lines of `plugin.xml`, the attributes of
//! `<idea-plugin>`, and the descriptor of each optional dependency whose extensions the build writes.

use std::borrow::Cow;

use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::Result;
use crate::manifest::declarative::{
    Declarative, Dependency, ExtensionOs, ExtensionPointArea, Extensions, Listener,
};
use crate::manifest::files::{HostPlace, PlannedFile};
use crate::manifest::points::{point_table, PointTable};
use crate::manifest::xml::{Lines, NONE};

/// The attributes of `<idea-plugin>` itself.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct RootAttributes {
    /// A link to the plugin's page.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    /// `true` when the plugin cannot load or unload without a restart.
    #[serde(rename = "require-restart", skip_serializing_if = "Option::is_none")]
    pub require_restart: Option<String>,
}

/// Everything `declarative` adds to the descriptor.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Rendered {
    /// The attributes of `<idea-plugin>`.
    pub root_attributes: RootAttributes,
    /// Extra children of `<idea-plugin>`.
    pub lines: Vec<String>,
    /// The descriptors of optional dependencies whose extensions the build writes.
    pub files: Vec<PlannedFile>,
}

/// `String(value)` of an attribute's value.
fn js_string(value: &Value) -> Cow<'_, str> {
    match value {
        Value::String(text) => Cow::Borrowed(text),
        Value::Bool(true) => Cow::Borrowed("true"),
        Value::Bool(false) => Cow::Borrowed("false"),
        Value::Null => Cow::Borrowed("null"),
        other => Cow::Owned(other.to_string()),
    }
}

/// `String(flag)` of a flag that may be absent.
const fn flag(is_set: Option<bool>) -> Option<&'static str> {
    match is_set {
        Some(true) => Some("true"),
        Some(false) => Some("false"),
        None => None,
    }
}

/// The `<extensions>` element, each extension under its point's qualified name; nothing when there
/// is nothing to register.
fn render_extensions(out: &mut Lines, extensions: Option<&Extensions>, table: &PointTable) {
    let Some(extensions) = extensions.filter(|map| map.values().any(|entries| !entries.is_empty()))
    else {
        return;
    };
    out.open("extensions", NONE);
    for (point, entries) in extensions {
        let tags = table
            .points
            .get(point)
            .map_or(&[][..], |found| found.tags.as_slice());
        for entry in entries {
            let values: Vec<(&str, Cow<'_, str>)> = entry
                .iter()
                .map(|(name, value)| (name.as_str(), js_string(value)))
                .collect();
            let is_tag = |name: &str| tags.iter().any(|tag| tag == name);
            let attributes = values
                .iter()
                .filter(|(name, _)| !is_tag(name))
                .map(|(name, text)| (*name, Some(text.as_ref())));
            if !values.iter().any(|(name, _)| is_tag(name)) {
                out.empty(point, attributes);
                continue;
            }
            out.open(point, attributes);
            for (name, text) in values.iter().filter(|(name, _)| is_tag(name)) {
                out.text(name, NONE, text);
            }
            out.close(point);
        }
    }
    out.close("extensions");
}

/// The descriptor file of an optional dependency.
fn config_file_of(dependency: &Dependency) -> Option<Cow<'_, str>> {
    if let Some(file) = &dependency.config_file {
        return Some(Cow::Borrowed(file));
    }
    dependency
        .extensions
        .as_ref()
        .map(|_| Cow::Owned(format!("{}.xml", dependency.plugin)))
}

/// A `<depends>` per dependency.
fn render_depends(out: &mut Lines, depends: &[Dependency]) {
    for dependency in depends {
        let config_file = config_file_of(dependency);
        let attributes = [
            ("optional", dependency.is_optional.then_some("true")),
            ("config-file", config_file.as_deref()),
        ];
        out.text("depends", attributes, &dependency.plugin);
    }
}

/// The element of a list of listeners; nothing when there are none.
fn render_listeners(out: &mut Lines, name: &str, listeners: Option<&Vec<Listener>>) {
    let Some(listeners) = listeners.filter(|list| !list.is_empty()) else {
        return;
    };
    out.open(name, NONE);
    for listener in listeners {
        let attributes = [
            ("topic", Some(listener.topic.as_str())),
            ("class", Some(listener.class.as_str())),
            ("os", listener.operating_system.map(ExtensionOs::as_str)),
            ("activeInTestMode", flag(listener.active_in_test_mode)),
            (
                "activeInHeadlessMode",
                flag(listener.active_in_headless_mode),
            ),
        ];
        out.empty("listener", attributes);
    }
    out.close(name);
}

/// `<extensionPoints>`; nothing when there are none.
fn render_extension_points(out: &mut Lines, declarative: &Declarative) {
    let Some(points) = declarative
        .extension_points
        .as_ref()
        .filter(|list| !list.is_empty())
    else {
        return;
    };
    out.open("extensionPoints", NONE);
    for point in points {
        let attributes = [
            ("name", Some(point.name.as_str())),
            ("interface", point.interface.as_deref()),
            ("beanClass", point.bean_class.as_deref()),
            ("dynamic", flag(Some(point.is_dynamic))),
            ("area", point.area.map(ExtensionPointArea::as_str)),
        ];
        let clauses = point.with.as_deref().unwrap_or_default();
        if clauses.is_empty() {
            out.empty("extensionPoint", attributes);
            continue;
        }
        out.open("extensionPoint", attributes);
        for clause in clauses {
            let clause_attributes = [
                ("attribute", clause.attribute.as_deref()),
                ("tag", clause.tag.as_deref()),
                ("implements", Some(clause.implements.as_str())),
            ];
            out.empty("with", clause_attributes);
        }
        out.close("extensionPoint");
    }
    out.close("extensionPoints");
}

/// The lines `declarative` adds to `<idea-plugin>`, in the TypeScript's order.
fn render_lines(declarative: &Declarative, table: &PointTable) -> Vec<String> {
    let mut out = Lines::default();
    if let Some(product) = &declarative.product_descriptor {
        let attributes = [
            ("code", Some(product.code.as_str())),
            ("release-date", Some(product.release_date.as_str())),
            ("release-version", Some(product.release_version.as_str())),
            ("optional", flag(product.is_optional)),
            ("eap", flag(product.is_eap)),
        ];
        out.empty("product-descriptor", attributes);
    }
    if let Some(notes) = &declarative.change_notes {
        out.text("change-notes", NONE, notes);
    }
    render_depends(&mut out, declarative.depends.as_deref().unwrap_or_default());
    for plugin in declarative.incompatible_with.iter().flatten() {
        out.text("incompatible-with", NONE, plugin);
    }
    if let Some(bundle) = &declarative.resource_bundle {
        out.text("resource-bundle", NONE, bundle);
    }
    render_extension_points(&mut out, declarative);
    render_extensions(&mut out, declarative.extensions.as_ref(), table);
    render_listeners(
        &mut out,
        "applicationListeners",
        declarative.application_listeners.as_ref(),
    );
    render_listeners(
        &mut out,
        "projectListeners",
        declarative.project_listeners.as_ref(),
    );
    out.into_lines()
}

/// The descriptor of an optional dependency whose extensions the build writes.
fn descriptor_of(dependency: &Dependency, table: &PointTable) -> Option<PlannedFile> {
    let extensions = dependency.extensions.as_ref()?;
    let mut out = Lines::default();
    out.open("idea-plugin", NONE);
    render_extensions(&mut out, Some(extensions), table);
    out.close("idea-plugin");
    let file = config_file_of(dependency).unwrap_or_default();
    Some(PlannedFile::Text {
        to: format!("{}/META-INF/{file}", HostPlace::Resources.path()),
        text: out.into_text(),
    })
}

/// `renderDeclarative`: everything an already checked `declarative` adds to the descriptor.
pub fn render_declarative(declarative: &Declarative) -> Result<Rendered> {
    let table = point_table()?;
    let files = declarative
        .depends
        .as_deref()
        .unwrap_or_default()
        .par_iter()
        .filter_map(|dependency| descriptor_of(dependency, table))
        .collect();
    Ok(Rendered {
        root_attributes: RootAttributes {
            url: declarative.url.clone(),
            require_restart: flag(declarative.is_restart_required).map(str::to_owned),
        },
        lines: render_lines(declarative, table),
        files,
    })
}
