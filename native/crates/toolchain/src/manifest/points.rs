//! The extension points that need no class, read from the data the generated tables are dumped
//! into (`bun run gen:manifest`), in the order the generated schema lists them.

use std::sync::OnceLock;

use indexmap::IndexMap;
use serde::Deserialize;

use crate::error::{Error, Result};

/// The generated tables, as `gen:manifest` writes them.
const DATA: &str = include_str!("../../data/extension-points.json");

/// The type of an attribute's value.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum ValueType {
    /// Text, maybe one of a closed set.
    String,
    /// `true` or `false`.
    Boolean,
    /// A whole number.
    Integer,
}

/// One attribute an extension of a point takes.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct Attribute {
    /// The attribute's name.
    pub(crate) name: String,
    /// The type of its value.
    #[serde(rename = "type")]
    pub(crate) value_type: ValueType,
    /// The values a closed set allows.
    pub(crate) values: Option<Vec<String>>,
    /// The shortest text allowed.
    pub(crate) min_length: Option<usize>,
    /// Every extension must give it.
    pub(crate) is_required: bool,
}

/// One extension point as the data lists it.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct RawPoint {
    name: String,
    attributes: Vec<Attribute>,
    tags: Vec<String>,
}

/// The generated tables as the data lists them.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct RawTable {
    model_build: String,
    points: Vec<RawPoint>,
}

/// One extension point: its attributes in schema order and the ones written as child tags.
#[derive(Debug)]
pub(crate) struct Point {
    /// The attributes by name, in the order zod gives a parsed extension's keys.
    pub(crate) attributes: IndexMap<String, Attribute>,
    /// The attributes written as child tags rather than attributes.
    pub(crate) tags: Vec<String>,
}

/// The extension points that need no class.
#[derive(Debug)]
pub(crate) struct PointTable {
    /// The IDE build the points were read from.
    pub(crate) model_build: String,
    /// The points by qualified name, in the generated schema's order.
    pub(crate) points: IndexMap<String, Point>,
}

/// The table, read once.
static TABLE: OnceLock<std::result::Result<PointTable, String>> = OnceLock::new();

/// Reads the embedded data.
fn read() -> std::result::Result<PointTable, String> {
    let raw: RawTable = serde_json::from_str(DATA).map_err(|error| error.to_string())?;
    let points = raw
        .points
        .into_iter()
        .map(|point| {
            let attributes = point
                .attributes
                .into_iter()
                .map(|attribute| (attribute.name.clone(), attribute))
                .collect();
            let entry = Point {
                attributes,
                tags: point.tags,
            };
            (point.name, entry)
        })
        .collect();
    Ok(PointTable {
        model_build: raw.model_build,
        points,
    })
}

/// The extension points that need no class.
pub(crate) fn point_table() -> Result<&'static PointTable> {
    TABLE.get_or_init(read).as_ref().map_err(|error| {
        Error::Build(format!(
            "the embedded extension point data is broken ({error}); run bun run gen:manifest"
        ))
    })
}
