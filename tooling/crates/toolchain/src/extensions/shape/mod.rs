//! What can cross between a JVM method and Node: the "shape" of an answer, by
//! value or, for an object of the IDE, by handle. The build derives it from the
//! method's JVM result once; it types the TypeScript side, checks what Node
//! answers, and picks the Kotlin reader.

pub(crate) mod adapters;
pub(crate) mod kotlin;
pub(crate) mod ts_types;

use std::sync::Arc;

use serde::Serialize;

use crate::extensions::jvm::signature::{JvmType, Variance};
use crate::extensions::model::IndexedModel;
use crate::metadata::TypeKind;

/// The closed set of answers.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum ShapeKind {
    Void,
    Boolean,
    Byte,
    Short,
    Int,
    Long,
    Float,
    Double,
    String,
    Enum,
    List,
    StringArray,
    /// An object of the IDE by handle, or an array, set or map the bridge decodes.
    Object,
}

impl ShapeKind {
    /// The name the TypeScript build gives the kind.
    pub(crate) fn as_str(self) -> &'static str {
        match self {
            Self::Void => "void",
            Self::Boolean => "boolean",
            Self::Byte => "byte",
            Self::Short => "short",
            Self::Int => "int",
            Self::Long => "long",
            Self::Float => "float",
            Self::Double => "double",
            Self::String => "string",
            Self::Enum => "enum",
            Self::List => "list",
            Self::StringArray => "stringArray",
            Self::Object => "object",
        }
    }
}

/// The shape of one answer; `item` is the element of a list, `enum_type` the enum's class.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Shape {
    pub(crate) kind: ShapeKind,
    pub(crate) is_nullable: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) item: Option<Box<Shape>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) enum_type: Option<Arc<str>>,
}

impl Shape {
    /// A shape that is neither a list nor an enum.
    pub(crate) fn plain(kind: ShapeKind, is_nullable: bool) -> Self {
        Self {
            kind,
            is_nullable,
            item: None,
            enum_type: None,
        }
    }
}

/// The scalar a primitive code or a class name crosses as.
fn scalar(name: &str) -> Option<ShapeKind> {
    Some(match name {
        "Z" | "java.lang.Boolean" => ShapeKind::Boolean,
        "B" | "java.lang.Byte" => ShapeKind::Byte,
        "S" | "java.lang.Short" => ShapeKind::Short,
        "I" | "java.lang.Integer" => ShapeKind::Int,
        "J" | "java.lang.Long" => ShapeKind::Long,
        "F" | "java.lang.Float" => ShapeKind::Float,
        "D" | "java.lang.Double" => ShapeKind::Double,
        "V" | "kotlin.Unit" => ShapeKind::Void,
        // A `Char` crosses as text, which the override cuts to its first character
        "C" | "java.lang.Character" | "java.lang.String" | "java.lang.CharSequence" => {
            ShapeKind::String
        }
        _ => return None,
    })
}

fn is_list(name: &str) -> bool {
    matches!(
        name,
        "java.util.List" | "java.util.Collection" | "java.lang.Iterable"
    )
}

/// Names a platform method gives a collection it wants filled.
const OUT_NAMES: [&str; 4] = ["result", "results", "sink", "collector"];

fn is_collection(name: &str) -> bool {
    matches!(
        name,
        "java.util.List" | "java.util.Collection" | "java.util.Set" | "java.util.Map"
    )
}

/// Whether a parameter is a collection the method fills (`? super X`, or named so), which therefore crosses by
/// handle: a copy would swallow what the extension adds.
pub(crate) fn is_out_parameter(jvm_type: &JvmType, name: &str) -> bool {
    let JvmType::Class { name: class, args } = jvm_type else {
        return false;
    };
    let is_consumer = args
        .iter()
        .any(|argument| argument.variance == Variance::Contravariant);
    is_collection(class) && (is_consumer || OUT_NAMES.contains(&name))
}

/// The shape of a JVM result, or why no answer of TypeScript can stand for it (the build error's reason).
pub(crate) fn shape_of(
    jvm_type: &JvmType,
    is_nullable: bool,
    model: &IndexedModel,
) -> Result<Shape, String> {
    match jvm_type {
        JvmType::Primitive { code } => {
            let mut buffer = [0; 4];
            scalar(code.encode_utf8(&mut buffer))
                .map(|kind| Shape::plain(kind, false))
                .ok_or_else(|| "an unknown primitive".to_owned())
        }
        JvmType::Array { element } => {
            let is_string_array = element.class_name() == Some("java.lang.String");
            if is_string_array {
                Ok(Shape::plain(ShapeKind::StringArray, is_nullable))
            } else {
                Ok(Shape::plain(ShapeKind::Object, is_nullable))
            }
        }
        JvmType::Spelled { text } => Err(format!("{text} is Kotlin source, not a type")),
        JvmType::Variable { name } => Err(format!(
            "the type variable {name} stands for a type the generated class does not know"
        )),
        JvmType::Class { name, args } => {
            if let Some(kind) = scalar(name) {
                return Ok(Shape::plain(kind, is_nullable && kind != ShapeKind::Void));
            }
            if is_list(name) {
                let item_type = args.first().and_then(|argument| argument.jvm_type.as_ref());
                let Some(item_type) = item_type else {
                    return Ok(Shape::plain(ShapeKind::Object, is_nullable));
                };
                let item = shape_of(item_type, false, model)?;
                let is_object_item = item.kind == ShapeKind::Object;
                if is_object_item {
                    return Ok(Shape::plain(ShapeKind::Object, is_nullable));
                }
                let is_void_item = item.kind == ShapeKind::Void;
                if is_void_item {
                    return Err("a list of nothing cannot cross by value".to_owned());
                }
                return Ok(Shape {
                    kind: ShapeKind::List,
                    is_nullable,
                    item: Some(Box::new(item)),
                    enum_type: None,
                });
            }
            if model
                .find_type(name)
                .is_some_and(|found| found.kind == TypeKind::Enum)
            {
                return Ok(Shape {
                    kind: ShapeKind::Enum,
                    is_nullable,
                    item: None,
                    enum_type: Some(Arc::clone(name)),
                });
            }
            Ok(Shape::plain(ShapeKind::Object, is_nullable))
        }
    }
}

#[cfg(test)]
mod tests {
    use crate::extensions::jvm::signature::{parse_method_signature, Interner};
    use crate::extensions::shape::is_out_parameter;

    #[test]
    fn only_a_collection_the_method_fills_crosses_by_handle() {
        let signature =
            "(Ljava/util/Collection<-Ljava/lang/String;>;Ljava/util/List<Ljava/lang/String;>;)V";
        let method = parse_method_signature(signature, &mut Interner::default()).unwrap();
        assert!(is_out_parameter(&method.parameters[0], "markers"));
        assert!(!is_out_parameter(&method.parameters[1], "elements"));
        assert!(is_out_parameter(&method.parameters[1], "result"));
    }
}
