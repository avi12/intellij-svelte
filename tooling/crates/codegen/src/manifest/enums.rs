//! The Java enums the attributes of the typed points take, each written as one name for the value
//! and its type, so `declarative.extensions` takes `NotificationGroupDisplayType.BALLOON`.

use indexmap::IndexMap;
use toolchain::metadata::{AttributeType, ExtensionPoint};
use toolchain::quoted;

use crate::error::{Error, Result};
use crate::manifest::is_typable;

const LINE_WIDTH: usize = 120;
/// The suffixes a bean class carries that say nothing about the enum nested in it.
const BEAN_SUFFIXES: [&str; 3] = ["ExtensionPoint", "Bean", "EP"];

/// A Java enum an attribute of a typed point takes.
pub(crate) struct BeanEnum<'m> {
    /// The name the package gives it.
    pub(crate) name: String,
    pub(crate) values: &'m [String],
    /// The attributes that take it, as `<attribute>` of `<point>`.
    used_by: Vec<String>,
}

/// The enums by their Java type, in the order the points first use them.
pub(crate) type BeanEnums<'m> = IndexMap<&'m str, BeanEnum<'m>>;

/// The first capitalised word of a name: `Display` of `DisplayType`.
fn first_word(name: &str) -> &str {
    if !name.starts_with(|first: char| first.is_ascii_uppercase()) {
        return "";
    }
    let is_inside = |character: char| character.is_ascii_lowercase() || character.is_ascii_digit();
    let end = name
        .char_indices()
        .skip(1)
        .find(|&(_, character)| !is_inside(character))
        .map_or(name.len(), |(position, _)| position);
    name.get(..end).unwrap_or(name)
}

/// The name of a Java enum in `TypeScript`: its simple name, and for a nested one the outer class's
/// name (a bean's `EP` suffix dropped) before it, a word the two share at the join written once.
fn enum_name(java_type: &str) -> String {
    let simple = java_type
        .rsplit_once('.')
        .map_or(java_type, |(_, simple)| simple);
    let mut parts = simple.split('$');
    let outermost = parts.next().unwrap_or_default().to_owned();
    parts.fold(outermost, |name, inner| {
        let prefix = BEAN_SUFFIXES
            .iter()
            .find_map(|suffix| name.strip_suffix(suffix))
            .unwrap_or(&name);
        let shared = first_word(inner);
        let joined = if prefix.ends_with(shared) {
            inner.get(shared.len()..).unwrap_or_default()
        } else {
            inner
        };
        format!("{prefix}{joined}")
    })
}

/// A constant's name as a member: as the Java source has it, or upper snake case for a Kotlin-style
/// `PascalCase` one.
pub(crate) fn member_name(value: &str) -> String {
    let mut name = String::with_capacity(value.len());
    let mut is_after_word = false;
    for character in value.chars() {
        let is_word_start = is_after_word && character.is_ascii_uppercase();
        if is_word_start {
            name.push('_');
        }
        is_after_word = character.is_ascii_lowercase() || character.is_ascii_digit();
        let is_part = character.is_ascii_alphanumeric() || "_$".contains(character);
        name.push(if is_part {
            character.to_ascii_uppercase()
        } else {
            '_'
        });
    }
    name
}

/// The enums the typed attributes of the points take, one per Java type.
pub(crate) fn bean_enums<'m>(points: &[&'m ExtensionPoint]) -> Result<BeanEnums<'m>> {
    let mut enums = BeanEnums::new();
    for point in points {
        for attribute in &point.attributes {
            let is_enum = is_typable(attribute) && attribute.kind == AttributeType::Enum;
            let (true, Some(java_type), Some(values)) =
                (is_enum, &attribute.java_type, &attribute.enum_values)
            else {
                continue;
            };
            let known = enums.entry(java_type.as_str()).or_insert_with(|| BeanEnum {
                name: enum_name(java_type),
                values,
                used_by: Vec::new(),
            });
            known.values = values;
            known
                .used_by
                .push(format!("`{}` of `{}`", attribute.name, point.name));
        }
    }
    let mut by_name: IndexMap<&str, Vec<&str>> = IndexMap::new();
    for (java_type, found) in &enums {
        by_name.entry(&found.name).or_default().push(java_type);
    }
    if let Some((name, types)) = by_name.iter().find(|(_, types)| types.len() > 1) {
        return Err(Error::EnumClash {
            types: types.join(" and "),
            name: (*name).to_owned(),
        });
    }
    Ok(enums)
}

fn render_enum(java_type: &str, found: &BeanEnum<'_>) -> String {
    let name = &found.name;
    let members: Vec<String> = found
        .values
        .iter()
        .map(|value| format!("  {}: {}", member_name(value), quoted(value)))
        .collect();
    let alias = format!("export type {name} = (typeof {name})[keyof typeof {name}];");
    let is_one_line = alias.len() <= LINE_WIDTH;
    let alias = if is_one_line {
        alias
    } else {
        format!("export type {name} =\n  (typeof {name})[keyof typeof {name}];")
    };
    [
        "/**".to_owned(),
        format!(" * Enum `{java_type}`"),
        format!(" * What {} takes", found.used_by.join(", ")),
        " */".to_owned(),
        format!("export const {name} = {{"),
        members.join(",\n"),
        "} as const;".to_owned(),
        String::new(),
        format!("/** One of `{name}`'s values. */"),
        alias,
    ]
    .join("\n")
}

/// The text of `src/manifest/generated/enums.ts`.
pub(crate) fn render(build: &str, enums: &BeanEnums<'_>) -> String {
    let rendered: Vec<String> = enums
        .iter()
        .map(|(java_type, found)| render_enum(java_type, found))
        .collect();
    [
        format!("// Generated by `bun run gen:manifest` from the metadata model of {build}. Do not edit."),
        "// The Java enums the attributes of the typed extension points take, each one name for the value and its type."
            .to_owned(),
        String::new(),
        rendered.join("\n\n"),
        String::new(),
    ]
    .join("\n")
}
