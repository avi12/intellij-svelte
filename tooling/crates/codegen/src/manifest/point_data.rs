//! The extension point tables as plain data, which the Rust toolchain embeds: each point's
//! attributes as its zod schema takes them, and its child tags. What every extension accepts beside
//! its point's attributes is read from `src/manifest/point-schema.ts`, which builds those schemas.

mod common;

use std::path::Path;

use indexmap::IndexMap;
use serde::Serialize;
use toolchain::metadata::{AttributeType, BeanAttribute, ExtensionPoint};

use crate::error::{Error, Result};
use crate::manifest::enums::{member_name, BeanEnums};
use crate::manifest::tables::tags_of;
use crate::manifest::typable_attributes;

/// The type of a value, as JSON Schema names it.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "lowercase")]
enum ValueType {
    String,
    Boolean,
    Integer,
    Number,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Attribute {
    name: String,
    #[serde(rename = "type")]
    value_type: ValueType,
    #[serde(skip_serializing_if = "Option::is_none")]
    values: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    min_length: Option<u32>,
    is_required: bool,
}

#[derive(Serialize)]
struct Point<'m> {
    name: &'m str,
    attributes: Vec<Attribute>,
    tags: Vec<&'m str>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Table<'m> {
    model_build: &'m str,
    points: Vec<Point<'m>>,
}

/// The values of a generated enum, which holds one per member name.
fn enum_values(values: &[String]) -> Vec<String> {
    let by_member: IndexMap<String, &String> = values
        .iter()
        .map(|value| (member_name(value), value))
        .collect();
    by_member.into_values().cloned().collect()
}

fn attribute_of(attribute: &BeanAttribute, enums: &BeanEnums<'_>) -> Attribute {
    let values = attribute
        .java_type
        .as_deref()
        .and_then(|java_type| enums.get(java_type))
        .map(|found| enum_values(found.values));
    let value_type = match attribute.kind {
        _ if values.is_some() => ValueType::String,
        AttributeType::Boolean => ValueType::Boolean,
        AttributeType::Int => ValueType::Integer,
        AttributeType::Number => ValueType::Number,
        AttributeType::String
        | AttributeType::Enum
        | AttributeType::Class
        | AttributeType::Other => ValueType::String,
    };
    Attribute {
        name: attribute.name.clone(),
        value_type,
        values,
        min_length: None,
        is_required: attribute.is_required,
    }
}

/// The JSON, compact: the repository's formatter lays it out.
pub(crate) fn render(
    root: &Path,
    build: &str,
    points: &[&ExtensionPoint],
    enums: &BeanEnums<'_>,
) -> Result<String> {
    let common = common::attributes(root)?;
    let points = points
        .iter()
        .map(|point| {
            let mut attributes = common.clone();
            // An attribute of the bean with a common name replaces the common one, in its place
            for attribute in typable_attributes(point) {
                attributes.insert(attribute.name.clone(), attribute_of(attribute, enums));
            }
            Point {
                name: &point.name,
                attributes: attributes.into_values().collect(),
                tags: tags_of(point).collect(),
            }
        })
        .collect();
    let table = Table {
        model_build: build,
        points,
    };
    serde_json::to_string(&table).map_err(|source| Error::Json {
        name: "the extension point data".to_owned(),
        source,
    })
}
