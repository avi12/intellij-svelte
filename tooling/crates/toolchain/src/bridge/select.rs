//! Which classes of a model get typings.

use std::collections::{BTreeMap, HashMap, HashSet};

use crate::metadata::{ApiStatus, Model, ModelType, TypeKind};

/// Names a module already has, which a class of the same simple name must not take.
const RESERVED_IDENTIFIERS: [&str; 20] = [
    "Array",
    "Boolean",
    "Date",
    "Error",
    "Function",
    "Iterable",
    "Iterator",
    "JavaObject",
    "Map",
    "Number",
    "Object",
    "Partial",
    "Promise",
    "Readonly",
    "Record",
    "Set",
    "String",
    "Symbol",
    "Topic",
    "javaClass",
];
const NOT_COVERED_PREFIXES: [&str; 2] = ["kotlin.", "kotlinx."];
/// What follows a `$` in a class the compiler made.
const SYNTHETIC_SUFFIXES: [&str; 4] = ["Companion", "DefaultImpls", "WhenMappings", "lambda"];

/// Which classes get typings: package patterns (`a.b.*` for one package, `a.b.**` for it and
/// below) and exact names.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Selection<'s> {
    pub(crate) packages: &'s [&'s str],
    pub(crate) classes: &'s [&'s str],
}

/// A class the typings cover: where its module is and what its interface is called.
#[derive(Debug)]
pub(crate) struct CoveredClass<'m> {
    pub(crate) found: &'m ModelType,
    pub(crate) identifier: String,
    /// The module path without extension, like `com/intellij/openapi/project/Project`.
    pub(crate) path: String,
}

/// The covered classes by full name.
pub(crate) type Covered<'m> = BTreeMap<&'m str, CoveredClass<'m>>;

fn matches_package(class_name: &str, pattern: &str) -> bool {
    let owner = class_name.rsplit_once('.').map_or("", |(owner, _)| owner);
    if let Some(root) = pattern.strip_suffix(".**") {
        let below = owner.strip_prefix(root);
        return below.is_some_and(|rest| rest.is_empty() || rest.starts_with('.'));
    }
    pattern.strip_suffix(".*") == Some(owner)
}

fn is_synthetic(name: &str) -> bool {
    let has_compiler_suffix = name.split('$').skip(1).any(|after| {
        after.starts_with(|first: char| first.is_ascii_digit())
            || SYNTHETIC_SUFFIXES
                .iter()
                .any(|suffix| after.starts_with(suffix))
    });
    has_compiler_suffix || name.starts_with("access$") || name.contains("lambda$")
}

/// The identifier of a class in TypeScript: its simple name, nested classes joined by `_`, a clash
/// with a global suffixed.
fn identifier_of(class_name: &str) -> String {
    let simple = class_name
        .rsplit_once('.')
        .map_or(class_name, |(_, simple)| simple)
        .replace('$', "_");
    let is_reserved = RESERVED_IDENTIFIERS.contains(&simple.as_str());
    if is_reserved {
        return format!("{simple}_");
    }
    simple
}

fn is_coverable(found: &ModelType) -> bool {
    let is_internal = found.api_status.contains(&ApiStatus::Internal);
    let is_left_out = NOT_COVERED_PREFIXES
        .iter()
        .any(|prefix| found.name.starts_with(prefix));
    !is_internal && !is_left_out && !is_synthetic(&found.name) && found.kind != TypeKind::Annotation
}

/// Picks the classes that get typings: those the selection names, and every supertype of them that
/// the model has, so an interface can extend what it extends. Enums are left out; they cross as
/// names.
pub(crate) fn select_classes<'m>(model: &'m Model, selection: Selection<'_>) -> Covered<'m> {
    let by_name: HashMap<&str, &ModelType> = model
        .types
        .iter()
        .map(|found| (found.name.as_str(), found))
        .collect();
    let exact: HashSet<&str> = selection.classes.iter().copied().collect();
    let mut wanted: HashSet<&str> = model
        .types
        .iter()
        .filter(|found| {
            let is_named = exact.contains(found.name.as_str())
                || selection
                    .packages
                    .iter()
                    .any(|pattern| matches_package(&found.name, pattern));
            is_named && is_coverable(found)
        })
        .map(|found| found.name.as_str())
        .collect();
    let mut queue: Vec<&str> = wanted.iter().copied().collect();
    while let Some(name) = queue.pop() {
        let Some(found) = by_name.get(name) else {
            continue;
        };
        for super_name in &found.super_types {
            let is_covered = by_name
                .get(super_name.as_str())
                .is_some_and(|parent| is_coverable(parent));
            let is_new = is_covered && wanted.insert(super_name);
            if is_new {
                queue.push(super_name);
            }
        }
    }
    wanted
        .into_iter()
        .filter_map(|name| {
            let found = *by_name.get(name)?;
            let covered = CoveredClass {
                found,
                identifier: identifier_of(name),
                path: name.replace('.', "/").replace('$', "_"),
            };
            (found.kind != TypeKind::Enum).then_some((found.name.as_str(), covered))
        })
        .collect()
}
