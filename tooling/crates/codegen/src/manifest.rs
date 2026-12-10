//! The typed manifest's generated files, from the metadata model: one zod schema per extension
//! point whose extensions are XML alone, the enums its attributes take, and the same tables as the
//! data the Rust toolchain embeds (rebuild the addon after).

mod enums;
mod point_data;
mod tables;
#[cfg(test)]
mod tests;

use std::path::Path;

use indexmap::IndexMap;
use toolchain::locale_compare;
use toolchain::metadata::{
    ApiStatus, AttributeType, AttributeVia, BeanAttribute, ExtensionPoint, Model,
};

use crate::error::Result;
use crate::format;
use crate::ide;
use crate::output::Output;

const TABLES_FILE: &str = "src/manifest/generated/extension-points.ts";
const ENUMS_FILE: &str = "src/manifest/generated/enums.ts";
const POINT_DATA_FILE: &str = "tooling/crates/toolchain/data/extension-points.json";
/// How the platform names an attribute that holds a class (the convention `DevKit`'s own
/// inspections go by), beside every name that ends in `Class`.
const CLASS_ATTRIBUTES: [&str; 4] = [
    "implementation",
    "className",
    "serviceInterface",
    "serviceImplementation",
];
const CLASS_SUFFIX: &str = "Class";

/// Whether an extension can say this in XML as one value: an attribute, or a tag holding text.
fn is_typable(attribute: &BeanAttribute) -> bool {
    match attribute.via {
        AttributeVia::Attribute => true,
        AttributeVia::Tag => attribute.kind != AttributeType::Other,
        AttributeVia::Other => false,
    }
}

/// The attributes the manifest types, the required ones first, each group by name.
fn typable_attributes(point: &ExtensionPoint) -> Vec<&BeanAttribute> {
    let mut attributes: Vec<&BeanAttribute> = point
        .attributes
        .iter()
        .filter(|attribute| is_typable(attribute))
        .collect();
    attributes.sort_by(|left, right| {
        right
            .is_required
            .cmp(&left.is_required)
            .then_with(|| locale_compare(&left.name, &right.name))
    });
    attributes
}

/// Whether a point nothing in the IDE proves to take a class still asks for one, going by the names
/// the platform gives such attributes: a required one, or any on a point no extension in the IDE
/// shows the use of.
fn is_class_taking_by_name(point: &ExtensionPoint) -> bool {
    point.attributes.iter().any(|attribute| {
        let name = attribute.name.as_str();
        let names_class = CLASS_ATTRIBUTES.contains(&name) || name.ends_with(CLASS_SUFFIX);
        names_class && (attribute.is_required || point.uses == 0)
    })
}

/// The extension points the typed manifest covers: beans no extension gives a class to, whose bean
/// class is not `@ApiStatus.Internal`; by name.
fn bean_points(model: &Model) -> Vec<&ExtensionPoint> {
    let mut points: Vec<&ExtensionPoint> = model
        .extension_points
        .iter()
        .filter(|point| {
            let is_internal = point.api_status.contains(&ApiStatus::Internal);
            point.is_pure_bean() && !is_internal && !is_class_taking_by_name(point)
        })
        .collect();
    points.sort_by(|left, right| locale_compare(&left.name, &right.name));
    points
}

pub(crate) fn outputs(root: &Path, ides: &[String]) -> Result<[Output; 3]> {
    let model = ide::generation_model(root, ides, TABLES_FILE)?;
    let points = bean_points(&model);
    let enums = enums::bean_enums(&points)?;
    let (tables, data) = rayon::join(
        || tables::render(&model.build, &points, &enums),
        || point_data::render(root, &model.build, &points, &enums),
    );
    let data = format::formatted(root, IndexMap::from([(POINT_DATA_FILE.to_owned(), data?)]))?;
    Ok([
        Output {
            path: TABLES_FILE,
            text: tables,
        },
        Output {
            path: ENUMS_FILE,
            text: enums::render(&model.build, &enums),
        },
        Output {
            path: POINT_DATA_FILE,
            text: data.into_values().collect(),
        },
    ])
}
