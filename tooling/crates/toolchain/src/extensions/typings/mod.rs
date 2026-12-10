//! `generated/extension-points.ts`: for every point an extension can be written
//! for, the methods its base type has, typed from the metadata model, so
//! `defineExtension("<point>", { ... })` is checked and completes.

pub(crate) mod sample;

use rayon::prelude::*;

use std::borrow::Cow;

use crate::extensions::model::IndexedModel;
use crate::extensions::plan::point::{resolve_point, ResolvedPoint};
use crate::extensions::shape::adapters::adapter_for;
use crate::extensions::shape::ts_types::{answer_type, out_type, shape_type, ts_type};
use crate::extensions::shape::{is_out_parameter, shape_of, ShapeKind};
use crate::extensions::surface::build_surface;
use crate::extensions::surface::constructor::base_constructor_arguments;
use crate::extensions::surface::exposed::expose_members;
use crate::extensions::surface::member::SurfaceMember;
use crate::javascript::value::quoted;
use crate::metadata::{AttributeType, BeanAttribute, ExtensionPoint};

const INDENT: &str = "  ";

/// The points of the model sorted by name, as `toSorted` with `<` orders them.
pub(crate) fn sorted_points(model: &IndexedModel) -> Vec<&ExtensionPoint> {
    let mut points: Vec<&ExtensionPoint> = model.model.extension_points.iter().collect();
    points.sort_by(|first, second| first.name.cmp(&second.name));
    points
}

fn identifier(name: &str) -> String {
    name.chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() {
                character
            } else {
                '_'
            }
        })
        .collect()
}

fn attribute_type(attribute: &BeanAttribute) -> String {
    match (attribute.kind, &attribute.enum_values) {
        (AttributeType::Boolean, _) => "boolean".to_owned(),
        (AttributeType::Int | AttributeType::Number, _) => "number".to_owned(),
        (AttributeType::Enum, Some(values)) => values
            .iter()
            .map(|value| quoted(value))
            .collect::<Vec<_>>()
            .join(" | "),
        _ => "string".to_owned(),
    }
}

fn is_plain_key(name: &str) -> bool {
    let mut characters = name.chars();
    characters
        .next()
        .is_some_and(|first| first.is_ascii_alphabetic() || first == '_')
        && characters.all(|character| character.is_ascii_alphanumeric() || character == '_')
}

fn attributes_type(point: &ResolvedPoint<'_>) -> String {
    let lines: Vec<String> = point
        .attributes
        .iter()
        .map(|attribute| {
            let key = if is_plain_key(&attribute.name) {
                attribute.name.clone()
            } else {
                quoted(&attribute.name)
            };
            let mark = if attribute.is_required { "" } else { "?" };
            format!("readonly {key}{mark}: {}", attribute_type(attribute))
        })
        .collect();
    if lines.is_empty() {
        "Record<never, never>".to_owned()
    } else {
        format!("{{ {} }}", lines.join("; "))
    }
}

/// A parameter's name where a TypeScript module may not bind it (`arguments` and `eval` are strict mode's).
fn binding(name: &str) -> Cow<'_, str> {
    if matches!(name, "arguments" | "eval") {
        Cow::Owned(format!("{name}_"))
    } else {
        Cow::Borrowed(name)
    }
}

fn member_type(member: &SurfaceMember<'_>, model: &IndexedModel) -> Option<String> {
    let shape = shape_of(&member.result, member.is_result_nullable, model).ok()?;
    let parameters: Vec<String> = member
        .parameters
        .iter()
        .enumerate()
        .map(|(index, jvm_type)| {
            let name = member
                .parameter_names
                .get(index)
                .map_or("", |name| name.as_ref());
            let text = if is_out_parameter(jvm_type, name) {
                out_type(jvm_type, model)
            } else {
                ts_type(Some(jvm_type), model)
            };
            let is_nullable = member.nullable_parameters.get(index) == Some(&true);
            if is_nullable {
                format!("{}: {text} | null", binding(name))
            } else {
                format!("{}: {text}", binding(name))
            }
        })
        .collect();
    let is_by_handle = shape.kind == ShapeKind::Object;
    let result = if is_by_handle {
        answer_type(&member.result, shape.is_nullable, model)
    } else {
        shape_type(&shape)
    };
    let method = format!("({}) => MaybePromise<{result}>", parameters.join(", "));
    let is_constant_able = parameters.is_empty() && shape.kind != ShapeKind::Void;
    Some(if is_constant_able {
        format!("{result} | ({method})")
    } else {
        method
    })
}

/// The lines of a point's required and optional members; none when an extension cannot be written for it.
struct Members {
    required: Vec<String>,
    optional: Vec<String>,
}

fn render_members(point: &ResolvedPoint<'_>, model: &IndexedModel) -> Option<Members> {
    let surface = build_surface(model, point.base_type).ok()?;
    base_constructor_arguments(&surface).ok()?;
    let adapter = adapter_for(point.base_type);
    let mut members = Members {
        required: Vec::new(),
        optional: Vec::new(),
    };
    for member in expose_members(&surface, adapter).members {
        match member_type(member, model) {
            Some(jvm_type) => {
                let (lines, mark) = if member.is_abstract {
                    (&mut members.required, "")
                } else {
                    (&mut members.optional, "?")
                };
                lines.push(format!(
                    "{INDENT}readonly {}{mark}: {jvm_type};",
                    member.name
                ));
            }
            None if member.is_abstract => return None,
            None => {}
        }
    }
    for method in adapter.map_or(&[][..], |adapter| adapter.methods) {
        let (lines, mark) = if method.is_required {
            (&mut members.required, "")
        } else {
            (&mut members.optional, "?")
        };
        lines.push(format!(
            "{INDENT}{}{mark}({}): MaybePromise<{}>;",
            method.name, method.parameters, method.result
        ));
    }
    Some(members)
}

fn declare(name: &str, lines: &[String]) -> String {
    if lines.is_empty() {
        return format!("type {name} = Record<never, never>;");
    }
    format!("interface {name} {{\n{}\n}}", lines.join("\n"))
}

/// What one point adds to the file: its interfaces under their key, and its entry.
struct Typed {
    key: String,
    interfaces: String,
    entry: String,
}

fn typed_point(model: &IndexedModel, candidate: &ExtensionPoint) -> Option<Typed> {
    let point = resolve_point(model, &candidate.name, false).ok()?;
    if !candidate.is_dynamic {
        return None;
    }
    let members = render_members(&point, model)?;
    let key = identifier(point.base_type);
    let interfaces = format!(
        "{}\n{}",
        declare(&format!("Required_{key}"), &members.required),
        declare(&format!("Optional_{key}"), &members.optional)
    );
    let entry = format!(
        "{INDENT}{}: ExtensionPoint<Required_{key}, Optional_{key}, {}>;",
        quoted(point.name),
        attributes_type(&point)
    );
    Some(Typed {
        key,
        interfaces,
        entry,
    })
}

/// The text of `generated/extension-points.ts`; a point is left out when an extension cannot be written for it
/// (internal, not a class, a method it must implement that cannot cross), and the header counts them.
pub(crate) fn render_extension_typings(model: &IndexedModel) -> String {
    let points = sorted_points(model);
    let typed: Vec<Option<Typed>> = points
        .par_iter()
        .map(|candidate| typed_point(model, candidate))
        .collect();
    let mut interfaces: Vec<(&str, &str)> = Vec::new();
    let mut entries: Vec<&str> = Vec::new();
    let mut left_out = 0_usize;
    for point in &typed {
        let Some(point) = point else {
            left_out += 1;
            continue;
        };
        match interfaces.iter_mut().find(|(key, _)| *key == point.key) {
            Some(slot) => slot.1 = &point.interfaces,
            None => interfaces.push((&point.key, &point.interfaces)),
        }
        entries.push(&point.entry);
    }
    let extras: String = ["IdeObject", "OutCollection"]
        .into_iter()
        .filter(|name| {
            let used = format!("{name}<");
            interfaces.iter().any(|(_, text)| text.contains(&used))
        })
        .flat_map(|name| [", ", name])
        .collect();
    let mut out = format!(
        "// Generated from the metadata model of {}. Do not edit: run `bun run gen:extensions`.\n// {} extension points an extension can be written for; {left_out} left out (see the catalog in API.md).\nimport type {{ EnumValue, ExtensionPoint, Handle, MaybePromise, TaggedMap{extras} }} from \"../types.ts\";\n\n",
        model.model.build,
        entries.len()
    );
    for (_, text) in interfaces {
        out.push_str(text);
        out.push_str("\n\n");
    }
    out.push_str(
        "/** Every extension point `defineExtension` accepts, with the methods and attributes an extension of it has. */\nexport interface ExtensionPoints {\n",
    );
    for entry in entries {
        out.push_str(entry);
        out.push('\n');
    }
    out.push_str("}\n");
    out
}
