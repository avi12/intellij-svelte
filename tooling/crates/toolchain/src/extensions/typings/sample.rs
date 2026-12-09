//! The generator proven on shapes, not on a handful of points: a sample of the
//! IDE's own extension points that covers every shape of base type, planned as
//! if an extension implemented everything it can. The host's Gradle build then
//! compiles what this writes (`scripts/extensions/compile-sample.ts`).

use std::collections::{HashSet, VecDeque};

use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::extensions::model::IndexedModel;
use crate::extensions::plan::point::resolve_point;
use crate::extensions::plan::{plan_extension, PlannedExtension, PointRules, RawExtension};
use crate::extensions::surface::build_surface;
use crate::extensions::text::ordered::OrderedMap;
use crate::extensions::typings::sorted_points;

const REFUSED: &str = "refused";
const DUMMY_VALUE: &str = "sample";
const REFUSAL_PREFIX: &str = "Error: extension point ";
const REASON_LENGTH: usize = 25;
const PER_REASON: usize = 2;
const EVERY_NTH: usize = 3;

/// One point of the catalog, as `typings/catalog.ts` lists it; only the point and the status are read.
#[derive(Debug, Deserialize)]
pub(crate) struct CatalogEntry {
    point: String,
    status: String,
}

/// The kinds of base type the sample draws from.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Category {
    VoidOnly,
    Suspend,
    ConstructorArguments,
    Generic,
    AbstractClass,
    Interface,
}

impl Category {
    fn as_str(self) -> &'static str {
        match self {
            Self::VoidOnly => "interface with void methods only",
            Self::Suspend => "has suspend methods",
            Self::ConstructorArguments => "abstract class whose constructor takes arguments",
            Self::Generic => "generic base type",
            Self::AbstractClass => "abstract class",
            Self::Interface => "interface",
        }
    }
}

/// One point of the sample: built into a class, or refused with the reason.
#[derive(Debug, Serialize)]
pub(crate) struct SampleResult {
    point: String,
    category: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    planned: Option<PlannedExtension>,
    #[serde(skip_serializing_if = "Option::is_none")]
    reason: Option<String>,
}

fn category_of(model: &IndexedModel, name: &str) -> Option<Category> {
    let point = resolve_point(model, name, false).ok()?;
    let surface = build_surface(model, point.base_type).ok()?;
    let constructors = &surface.constructors;
    let has_only_constructors_with_arguments =
        !constructors.is_empty() && constructors.iter().all(|parameters| !parameters.is_empty());
    let is_constructed_with_arguments =
        point.is_abstract_class && has_only_constructors_with_arguments;
    Some(if is_constructed_with_arguments {
        Category::ConstructorArguments
    } else if surface.supertype.contains('<') {
        Category::Generic
    } else if surface.members.iter().any(|member| member.is_suspend) {
        Category::Suspend
    } else if point.is_abstract_class {
        Category::AbstractClass
    } else if surface
        .members
        .iter()
        .all(|member| member.result.is_primitive('V'))
    {
        Category::VoidOnly
    } else {
        Category::Interface
    })
}

/// The reason a refusal is grouped by: the message without the point, cut short.
fn refusal_key(message: &str) -> String {
    let text = format!("Error: {message}");
    let reason = text
        .strip_prefix(REFUSAL_PREFIX)
        .and_then(|rest| {
            let (point, after) = rest.split_once(": ")?;
            (!point.is_empty() && !point.contains(char::is_whitespace)).then_some(after)
        })
        .unwrap_or(&text);
    reason.chars().take(REASON_LENGTH).collect()
}

fn refusal_examples(model: &IndexedModel) -> Vec<&str> {
    let refusals: Vec<Option<String>> = model
        .model
        .extension_points
        .par_iter()
        .map(|point| {
            resolve_point(model, &point.name, false)
                .err()
                .map(|message| refusal_key(&message))
        })
        .collect();
    let mut by_reason: Vec<(String, Vec<&str>)> = Vec::new();
    for (point, reason) in model.model.extension_points.iter().zip(refusals) {
        let Some(reason) = reason else {
            continue;
        };
        match by_reason.iter_mut().find(|(known, _)| *known == reason) {
            Some((_, names)) => names.push(&point.name),
            None => by_reason.push((reason, vec![&point.name])),
        }
    }
    by_reason
        .into_iter()
        .flat_map(|(_, names)| names.into_iter().take(PER_REASON))
        .collect()
}

/// Placeholder values for the attributes a point cannot do without, to plan it without an extension file.
pub(crate) fn dummy_attributes(model: &IndexedModel, name: &str) -> OrderedMap<Value> {
    let mut attributes = OrderedMap::default();
    for attribute in model
        .find_point(name)
        .map_or(&[][..], |point| point.attributes.as_slice())
    {
        let is_plain_required = attribute.is_required && attribute.implements.is_none();
        if is_plain_required {
            attributes.set(
                attribute.name.clone(),
                Value::String(DUMMY_VALUE.to_owned()),
            );
        }
    }
    attributes
}

fn try_plan(model: &IndexedModel, name: &str, rules: &PointRules) -> SampleResult {
    let category = category_of(model, name).map_or(REFUSED, Category::as_str);
    let extension = RawExtension::bare(name.to_owned(), dummy_attributes(model, name));
    let id = format!("sample-{}", name.replace('.', "-"));
    let (planned, reason) = match plan_extension(model, &extension, &id, rules, false) {
        Ok(planned) => (Some(planned), None),
        Err(reason) => (None, Some(reason)),
    };
    SampleResult {
        point: name.to_owned(),
        category,
        planned,
        reason,
    }
}

/// Plans a sample of the model's points: the catalog's working points first, then classes drawn evenly from every
/// category of base type (skipping points that are refused) up to `count`, then examples of every way a point is
/// refused, each with its reason. Without a count every point is planned.
pub(crate) fn plan_sample(
    model: &IndexedModel,
    wanted: Option<usize>,
    catalog: &[CatalogEntry],
    rules: &PointRules,
) -> Vec<SampleResult> {
    let Some(count) = wanted else {
        return sorted_points(model)
            .par_iter()
            .map(|point| try_plan(model, &point.name, rules))
            .collect();
    };
    let points = sorted_points(model);
    let categories: Vec<Option<Category>> = points
        .par_iter()
        .map(|point| {
            if point.is_dynamic {
                category_of(model, &point.name)
            } else {
                None
            }
        })
        .collect();
    let mut by_category: Vec<(Category, Vec<&str>)> = Vec::new();
    for (point, category) in points.iter().zip(categories) {
        let Some(category) = category else {
            continue;
        };
        match by_category.iter_mut().find(|(known, _)| *known == category) {
            Some((_, names)) => names.push(&point.name),
            None => by_category.push((category, vec![&point.name])),
        }
    }
    let mut queues: Vec<VecDeque<&str>> = Vec::with_capacity(by_category.len() + 1);
    queues.push(
        catalog
            .iter()
            .filter(|entry| entry.status != REFUSED)
            .map(|entry| entry.point.as_str())
            .collect(),
    );
    queues.extend(by_category.into_iter().map(|(_, names)| {
        names
            .into_iter()
            .step_by(EVERY_NTH)
            .collect::<VecDeque<_>>()
    }));
    let mut results = Vec::with_capacity(count);
    let mut seen = HashSet::new();
    let is_unfinished = |results: &Vec<SampleResult>, queues: &[VecDeque<&str>]| {
        results.len() < count && queues.iter().any(|queue| !queue.is_empty())
    };
    while is_unfinished(&results, &queues) {
        for queue in &mut queues {
            let Some(next) = queue.pop_front() else {
                continue;
            };
            let is_skipped = results.len() >= count || !seen.insert(next);
            if is_skipped {
                continue;
            }
            let result = try_plan(model, next, rules);
            if result.planned.is_some() {
                results.push(result);
            }
        }
    }
    let refusals: Vec<SampleResult> = refusal_examples(model)
        .into_par_iter()
        .map(|name| try_plan(model, name, rules))
        .collect();
    results.extend(refusals);
    results
}
