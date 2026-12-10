//! The TypeScript spelling of what crosses: parameters by their JVM type, and
//! answers by their shape.

use crate::extensions::jvm::signature::JvmType;
use crate::extensions::model::IndexedModel;
use crate::extensions::shape::{Shape, ShapeKind};
use crate::javascript::value as javascript;
use crate::metadata::TypeKind;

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
    let is_compound = text.contains(['|', '&']) || text.starts_with("readonly ");
    if is_compound {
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

/// How an object of the IDE is spelled where the platform passes it, and where an extension answers it.
const PASSED: &str = "Handle";
const ANSWERED: &str = "IdeObject";

fn class_type(
    name: &str,
    args: &[Option<&JvmType>],
    model: &IndexedModel,
    wrapper: &str,
) -> String {
    let argument = |index: usize| spelled(args.get(index).copied().flatten(), model, wrapper);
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
    format!("{wrapper}<{}>", javascript::quoted(name))
}

/// A JVM type as a parameter's TypeScript type: values by value, every other object of the IDE a `Handle`; an
/// unbound argument is unknown.
pub(crate) fn ts_type(jvm_type: Option<&JvmType>, model: &IndexedModel) -> String {
    spelled(jvm_type, model, PASSED)
}

/// A collection the method fills, as the `OutCollection` of its element.
pub(crate) fn out_type(jvm_type: &JvmType, model: &IndexedModel) -> String {
    let item = match jvm_type {
        JvmType::Class { args, .. } => args.first().and_then(|argument| argument.jvm_type.as_ref()),
        _ => None,
    };
    format!("OutCollection<{}>", spelled(item, model, ANSWERED))
}

/// A JVM result as what an extension answers when it crosses by handle.
pub(crate) fn answer_type(jvm_type: &JvmType, is_nullable: bool, model: &IndexedModel) -> String {
    let base = spelled(Some(jvm_type), model, ANSWERED);
    if is_nullable {
        format!("{base} | null | undefined")
    } else {
        base
    }
}

fn spelled(jvm_type: Option<&JvmType>, model: &IndexedModel, wrapper: &str) -> String {
    match jvm_type {
        None | Some(JvmType::Variable { .. } | JvmType::Spelled { .. }) => "unknown".to_owned(),
        Some(JvmType::Primitive { code }) => primitive_type(*code).to_owned(),
        Some(JvmType::Array { element }) => {
            format!(
                "readonly {}[]",
                wrapped(&spelled(Some(element), model, wrapper))
            )
        }
        Some(JvmType::Class { name, args }) => {
            let types: Vec<Option<&JvmType>> = args
                .iter()
                .map(|argument| argument.jvm_type.as_ref())
                .collect();
            class_type(name, &types, model, wrapper)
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
        // Spelled from the JVM type by `answer_type`; a shape alone does not name the class
        ShapeKind::Object => "unknown".to_owned(),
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
