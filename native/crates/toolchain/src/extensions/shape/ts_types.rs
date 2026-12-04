//! The TypeScript spelling of what crosses: parameters by their JVM type, and
//! answers by their shape.

use crate::extensions::jvm::signature::JvmType;
use crate::extensions::model::{IndexedModel, TypeKind};
use crate::extensions::shape::{Shape, ShapeKind};
use crate::javascript::value as javascript;

fn is_boxed_number(name: &str) -> bool {
    matches!(
        name,
        "java.lang.Byte"
            | "java.lang.Short"
            | "java.lang.Integer"
            | "java.lang.Long"
            | "java.lang.Float"
            | "java.lang.Double"
            | "java.lang.Number"
    )
}

fn is_text(name: &str) -> bool {
    matches!(
        name,
        "java.lang.String" | "java.lang.CharSequence" | "java.lang.Character"
    )
}

fn is_list(name: &str) -> bool {
    matches!(
        name,
        "java.util.List" | "java.util.Collection" | "java.lang.Iterable" | "java.util.Set"
    )
}

/// A union or intersection in parentheses, so `[]` applies to all of it.
fn wrapped(text: &str) -> String {
    if text.contains(['|', '&']) {
        format!("({text})")
    } else {
        text.to_owned()
    }
}

fn primitive_type(code: char) -> &'static str {
    match code {
        'Z' => "boolean",
        'C' => "string",
        'V' => "void",
        'B' | 'S' | 'I' | 'J' | 'F' | 'D' => "number",
        _ => "unknown",
    }
}

fn class_type(name: &str, args: &[Option<&JvmType>], model: &IndexedModel) -> String {
    let argument = |index: usize| ts_type(args.get(index).copied().flatten(), model);
    if is_text(name) {
        return "string".to_owned();
    }
    let is_boolean = name == "java.lang.Boolean";
    if is_boolean {
        return "boolean".to_owned();
    }
    if is_boxed_number(name) {
        return "number".to_owned();
    }
    let is_object = name == "java.lang.Object";
    if is_object {
        return "unknown".to_owned();
    }
    let is_unit = name == "kotlin.Unit";
    if is_unit {
        return "void".to_owned();
    }
    if is_list(name) {
        return format!("readonly {}[]", wrapped(&argument(0)));
    }
    let is_map = name == "java.util.Map";
    if is_map {
        return format!("TaggedMap<{}, {}>", argument(0), argument(1));
    }
    if model
        .find_type(name)
        .is_some_and(|found| found.kind == TypeKind::Enum)
    {
        return format!("EnumValue<{}>", javascript::quoted(name));
    }
    format!("Handle<{}>", javascript::quoted(name))
}

/// A JVM type as a parameter's TypeScript type: values by value, every other object of the IDE a `Handle`; an
/// unbound argument is unknown.
pub(crate) fn ts_type(jvm_type: Option<&JvmType>, model: &IndexedModel) -> String {
    match jvm_type {
        None | Some(JvmType::Variable { .. }) => "unknown".to_owned(),
        Some(JvmType::Primitive { code }) => primitive_type(*code).to_owned(),
        Some(JvmType::Array { element }) => {
            format!("readonly {}[]", wrapped(&ts_type(Some(element), model)))
        }
        Some(JvmType::Class { name, args }) => {
            let types: Vec<Option<&JvmType>> = args
                .iter()
                .map(|argument| argument.jvm_type.as_ref())
                .collect();
            class_type(name, &types, model)
        }
    }
}

/// A shape as the TypeScript type of what an extension answers.
pub(crate) fn shape_type(shape: &Shape) -> String {
    let base = match shape.kind {
        ShapeKind::List => format!(
            "readonly {}[]",
            wrapped(
                &shape
                    .item
                    .as_deref()
                    .map_or_else(|| "unknown".to_owned(), shape_type)
            )
        ),
        ShapeKind::Void => "void".to_owned(),
        ShapeKind::Boolean => "boolean".to_owned(),
        ShapeKind::String | ShapeKind::Enum => "string".to_owned(),
        ShapeKind::StringArray => "readonly string[]".to_owned(),
        ShapeKind::Byte
        | ShapeKind::Short
        | ShapeKind::Int
        | ShapeKind::Long
        | ShapeKind::Float
        | ShapeKind::Double => "number".to_owned(),
    };
    if shape.is_nullable {
        format!("{base} | null | undefined")
    } else {
        base
    }
}
