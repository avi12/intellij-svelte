//! A shape as Kotlin source: the reader of the host's `ValueKind`, the answer a
//! call gives when Node does not, and a value written into the class itself.

use serde_json::Value;

use crate::extensions::shape::{Shape, ShapeKind};
use crate::extensions::text::kotlin::{kotlin_string, write_kotlin_string};
use crate::javascript::value as javascript;

/// The Kotlin name of an enum class from its binary name.
fn enum_class(shape: &Shape) -> String {
    shape
        .enum_type
        .as_deref()
        .unwrap_or_default()
        .replace('$', ".")
}

/// Appends the `ValueKind` that turns Node's answer into the method's result.
pub(crate) fn write_kotlin_reader(out: &mut String, shape: &Shape) {
    let reader = match shape.kind {
        ShapeKind::List => {
            out.push_str("ValueKind.listOf(");
            match &shape.item {
                Some(item) => write_kotlin_reader(out, item),
                None => out.push_str("ValueKind.TEXT"),
            }
            out.push(')');
            return;
        }
        ShapeKind::Enum => {
            out.push_str("ValueKind.enumOf(");
            out.push_str(&enum_class(shape));
            out.push_str("::valueOf)");
            return;
        }
        ShapeKind::Boolean => "ValueKind.BOOLEAN",
        ShapeKind::Byte => "ValueKind.BYTE",
        ShapeKind::Short => "ValueKind.SHORT",
        ShapeKind::Int => "ValueKind.INT",
        ShapeKind::Long => "ValueKind.LONG",
        ShapeKind::Float => "ValueKind.FLOAT",
        ShapeKind::Double => "ValueKind.DOUBLE",
        ShapeKind::String => "ValueKind.TEXT",
        ShapeKind::StringArray => "ValueKind.TEXT_ARRAY",
        ShapeKind::Void => "ValueKind.UNIT",
        ShapeKind::Object => "ValueKind.jvm()",
    };
    out.push_str(reader);
}

/// What a call answers when Node cannot: nothing for a nullable result, else the zero of its kind; an enum or an
/// object that is not nullable has none, so the call throws and the IDE reports it.
pub(crate) fn kotlin_zero(shape: &Shape) -> &'static str {
    if shape.is_nullable {
        return "null";
    }
    match shape.kind {
        ShapeKind::Void => "Unit",
        ShapeKind::Boolean => "false",
        ShapeKind::Byte => "0.toByte()",
        ShapeKind::Short => "0.toShort()",
        ShapeKind::Int => "0",
        ShapeKind::Long => "0L",
        ShapeKind::Float => "0f",
        ShapeKind::Double => "0.0",
        ShapeKind::String => "\"\"",
        ShapeKind::StringArray => "emptyArray()",
        ShapeKind::List => "emptyList()",
        ShapeKind::Enum | ShapeKind::Object => "ExtensionCall.unanswered()",
    }
}

fn number_literal(value: f64, kind: ShapeKind) -> Result<String, String> {
    let text = javascript::number(value);
    match kind {
        ShapeKind::Byte => Ok(format!("{text}.toByte()")),
        ShapeKind::Short => Ok(format!("{text}.toShort()")),
        ShapeKind::Long => Ok(format!("{text}L")),
        ShapeKind::Float => Ok(format!("{text}f")),
        ShapeKind::Double if value.fract() == 0.0 && value.is_finite() => Ok(format!("{text}.0")),
        ShapeKind::Int | ShapeKind::Double => Ok(text),
        _ => Err(format!("{text} is not a {}", kind.as_str())),
    }
}

fn joined(
    items: &[Value],
    mut write: impl FnMut(&mut String, &Value) -> Result<(), String>,
) -> Result<String, String> {
    let mut out = String::new();
    for (i_item, item) in items.iter().enumerate() {
        let is_later = i_item > 0;
        if is_later {
            out.push_str(", ");
        }
        write(&mut out, item)?;
    }
    Ok(out)
}

/// A value of the given shape written as Kotlin source, for an answer fixed at build time; fails when the value is
/// not of the shape.
pub(crate) fn kotlin_literal(value: &Value, shape: &Shape) -> Result<String, String> {
    match (shape.kind, value) {
        (_, Value::Null) if shape.is_nullable => Ok("null".to_owned()),
        (kind, Value::Null) => Err(format!("a {} answer cannot be null", kind.as_str())),
        (ShapeKind::List, Value::Array(items)) => {
            let item_shape = shape.item.as_deref().unwrap_or(shape);
            let inner = joined(items, |out, item| {
                out.push_str(&kotlin_literal(item, item_shape)?);
                Ok(())
            })?;
            Ok(format!("listOf({inner})"))
        }
        (ShapeKind::StringArray, Value::Array(items)) => {
            let inner = joined(items, |out, item| {
                write_kotlin_string(out, &javascript::string(item));
                Ok(())
            })?;
            Ok(format!("arrayOf({inner})"))
        }
        (ShapeKind::Enum, Value::String(text)) => Ok(format!("{}.{text}", enum_class(shape))),
        (ShapeKind::String, Value::String(text)) => Ok(kotlin_string(text)),
        (ShapeKind::Boolean, Value::Bool(flag)) => Ok(flag.to_string()),
        (kind, Value::Number(_)) => number_literal(value.as_f64().unwrap_or(f64::NAN), kind),
        (kind, _) => Err(format!(
            "{} is not a {}",
            javascript::stringify(value),
            kind.as_str()
        )),
    }
}
