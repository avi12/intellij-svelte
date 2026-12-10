//! `src/manifest/generated/extension-points.ts`: the types of `declarative.extensions`, their
//! documentation in the editor and the build's validation all come from this one file.

use rayon::prelude::*;
use toolchain::metadata::{
    ApiStatus, AttributeType, AttributeVia, BeanAttribute, ExtensionPoint, PLATFORM_PLUGIN,
};
use toolchain::{locale_compare, quoted};

use crate::manifest::enums::BeanEnums;
use crate::manifest::{is_typable, typable_attributes};

const LINE_WIDTH: usize = 120;
const INDENT: &str = "      ";

fn schema_of(kind: AttributeType) -> &'static str {
    match kind {
        AttributeType::Boolean => "z.boolean()",
        AttributeType::Int => "z.int()",
        AttributeType::Number => "z.number()",
        // An attribute a converter reads is still one string in XML.
        AttributeType::String
        | AttributeType::Enum
        | AttributeType::Class
        | AttributeType::Other => "z.string()",
    }
}

fn render_key(name: &str) -> String {
    let is_part = |character: char| character.is_ascii_alphanumeric() || "_$".contains(character);
    let starts_well = name.starts_with(|first: char| !first.is_ascii_digit());
    let is_identifier = starts_well && name.chars().all(is_part);
    if is_identifier {
        return name.to_owned();
    }
    quoted(name)
}

fn attribute_comment(attribute: &BeanAttribute) -> Option<String> {
    let required = attribute.is_required.then(|| "Required".to_owned());
    let place = (attribute.via == AttributeVia::Tag)
        .then(|| format!("The text of a `<{}>` child tag", attribute.name));
    let converted = attribute
        .java_type
        .as_ref()
        .filter(|_| attribute.kind == AttributeType::Other)
        .map(|java_type| format!("Read into a `{java_type}`"));
    let parts: Vec<String> = [required, place, converted].into_iter().flatten().collect();
    (!parts.is_empty()).then(|| format!("/** {}. */", parts.join(". ")))
}

fn render_attribute(attribute: &BeanAttribute, enums: &BeanEnums<'_>) -> String {
    let named = attribute
        .java_type
        .as_deref()
        .and_then(|java_type| enums.get(java_type));
    let schema = named.map_or_else(
        || schema_of(attribute.kind).to_owned(),
        |found| format!("z.enum({})", found.name),
    );
    let optional = if attribute.is_required {
        ""
    } else {
        ".optional()"
    };
    let entry = format!(
        "{INDENT}{}: {schema}{optional}",
        render_key(&attribute.name)
    );
    match attribute_comment(attribute) {
        Some(comment) => format!("{INDENT}{comment}\n{entry}"),
        None => entry,
    }
}

fn describe_point(point: &ExtensionPoint) -> Vec<String> {
    let untyped: Vec<&str> = point
        .attributes
        .iter()
        .filter(|attribute| !is_typable(attribute))
        .map(|attribute| attribute.name.as_str())
        .collect();
    let status: Vec<&str> = point
        .api_status
        .iter()
        .filter(|&&word| word != ApiStatus::Internal)
        .map(|word| word.word())
        .collect();
    let mut lines = vec![
        format!("Bean `{}`", point.bean_class.as_deref().unwrap_or_default()),
        format!("The IDE itself registers {}", point.uses),
    ];
    if let Some(product) = &point.only_in {
        lines.push(format!("Only in {product} builds"));
    }
    let is_bundled_plugins = point.declaring_plugin != PLATFORM_PLUGIN;
    if is_bundled_plugins {
        lines.push(format!(
            "Declared by the plugin `{}`, which the plugin must depend on",
            point.declaring_plugin
        ));
    }
    if !point.is_dynamic {
        lines.push("Not dynamic: a plugin that registers it loads only after a restart".to_owned());
    }
    if !status.is_empty() {
        lines.push(format!("Marked {}", status.join(", ")));
    }
    if !untyped.is_empty() {
        lines.push(format!(
            "Not typed here, being collections or nested beans: {}",
            untyped.join(", ")
        ));
    }
    lines
}

fn render_point(point: &ExtensionPoint, enums: &BeanEnums<'_>) -> String {
    let entries: Vec<String> = typable_attributes(point)
        .into_iter()
        .map(|attribute| render_attribute(attribute, enums))
        .collect();
    let name = quoted(&point.name);
    let mut lines = vec!["  /**".to_owned()];
    lines.extend(
        describe_point(point)
            .into_iter()
            .map(|line| format!("   * {line}")),
    );
    lines.push("   */".to_owned());
    lines.push(format!("  {name}: pointSchema({{"));
    lines.push(format!("    point: {name},"));
    if entries.is_empty() {
        lines.push("    attributes: {}".to_owned());
    } else {
        lines.push("    attributes: {".to_owned());
        lines.push(entries.join(",\n"));
        lines.push("    }".to_owned());
    }
    lines.push("  })".to_owned());
    lines.join("\n")
}

fn enum_import(enums: &BeanEnums<'_>) -> Vec<String> {
    let mut names: Vec<&str> = enums.values().map(|found| found.name.as_str()).collect();
    if names.is_empty() {
        return Vec::new();
    }
    names.sort_by(|left, right| locale_compare(left, right));
    let from = "from \"#src/manifest/generated/enums.js\";";
    let inline = format!("import {{ {} }} {from}", names.join(", "));
    let is_one_line = inline.len() <= LINE_WIDTH;
    if is_one_line {
        return vec![inline];
    }
    let listed: Vec<String> = names.iter().map(|name| format!("  {name}")).collect();
    vec![
        "import {".to_owned(),
        listed.join(",\n"),
        format!("}} {from}"),
    ]
}

/// The tags of a point that are typed.
pub(crate) fn tags_of(point: &ExtensionPoint) -> impl Iterator<Item = &str> {
    point
        .attributes
        .iter()
        .filter(|attribute| attribute.via == AttributeVia::Tag && is_typable(attribute))
        .map(|attribute| attribute.name.as_str())
}

fn render_tags(points: &[&ExtensionPoint]) -> String {
    let entries: Vec<String> = points
        .iter()
        .filter_map(|point| {
            let tags: Vec<String> = tags_of(point).map(quoted).collect();
            (!tags.is_empty()).then(|| format!("  {}: [{}]", quoted(&point.name), tags.join(", ")))
        })
        .collect();
    if entries.is_empty() {
        return "{}".to_owned();
    }
    format!("{{\n{}\n}}", entries.join(",\n"))
}

/// The module's source, the same for the same model.
pub(crate) fn render(build: &str, points: &[&ExtensionPoint], enums: &BeanEnums<'_>) -> String {
    let rendered: Vec<String> = points
        .par_iter()
        .map(|point| render_point(point, enums))
        .collect();
    let mut lines = vec![
        format!("// Generated by `bun run gen:manifest` from the metadata model of {build}. Do not edit."),
        "import { z } from \"zod\";".to_owned(),
        String::new(),
    ];
    lines.extend(enum_import(enums));
    lines.extend([
        "import { pointSchema } from \"#src/manifest/point-schema.js\";".to_owned(),
        String::new(),
        "/** The IDE build the extension points below were read from. */".to_owned(),
        format!("export const MODEL_BUILD = {};", quoted(build)),
        String::new(),
        "/** The extensions of every extension point that needs no class, by the point's qualified name. */"
            .to_owned(),
        "export const BEAN_POINT_SHAPE = {".to_owned(),
        rendered.join(",\n"),
        "};".to_owned(),
        String::new(),
        "/** The attributes of each point that are written as child tags, not XML attributes. */"
            .to_owned(),
        format!(
            "export const BEAN_POINT_TAGS: Readonly<Record<string, readonly string[]>> = {};",
            render_tags(points)
        ),
        String::new(),
    ]);
    lines.join("\n")
}
