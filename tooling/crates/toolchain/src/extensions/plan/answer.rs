//! Results Node's answer has to be turned into: a `Char`, which crosses as text, and a Kotlin value class, which the
//! JVM returns unwrapped.

use crate::extensions::model::IndexedModel;
use crate::extensions::shape::{Shape, ShapeKind};
use crate::extensions::surface::member::SurfaceMember;

/// How an answer of the shape's type becomes the method's result.
#[derive(Debug, Clone)]
pub(crate) enum Conversion {
    Character,
    /// The value class by its Kotlin name, which is constructed around the answer.
    Value(String),
    /// A type parameter of the class itself, which no reader can be made for.
    Cast(String),
}

impl Conversion {
    /// What follows the call that reads the answer.
    pub(crate) fn suffix(&self) -> String {
        match self {
            Self::Character => "?.firstOrNull()".to_owned(),
            Self::Value(class) => format!("?.let {{ {class}(it) }}"),
            Self::Cast(name) => format!("?.let {{ it as {name} }}"),
        }
    }

    /// A value written into the class, from the literal of its shape.
    pub(crate) fn constant(&self, literal: &str) -> String {
        let is_null = literal == "null";
        if is_null {
            return literal.to_owned();
        }
        match self {
            Self::Character => format!("{literal}.first()"),
            Self::Value(class) => format!("{class}({literal})"),
            Self::Cast(name) => format!("{literal} as {name}"),
        }
    }

    /// What a result that may not be null answers when Node does not.
    pub(crate) fn default_answer(&self) -> &'static str {
        match self {
            Self::Character => "' '",
            Self::Value(_) | Self::Cast(_) => "ExtensionCall.unanswered()",
        }
    }
}

fn is_character(member: &SurfaceMember<'_>) -> bool {
    member.result.is_primitive('C') || member.result.class_name() == Some("java.lang.Character")
}

/// The conversion a member's result needs. A value class a plugin cannot construct is answered by handle instead,
/// which turns the shape into an object's.
pub(crate) fn conversion_of(
    model: &IndexedModel,
    member: &SurfaceMember<'_>,
    shape: &mut Shape,
    class_parameters: &[String],
) -> Option<Conversion> {
    let result = member
        .kotlin
        .as_ref()
        .map_or("", |kotlin| kotlin.result.trim_end_matches('?'));
    if let Some(name) = class_parameters.iter().find(|name| *name == result) {
        return Some(Conversion::Cast(name.clone()));
    }
    if is_character(member) {
        return Some(Conversion::Character);
    }
    let class = member.declared?.result.class_name.as_deref()?;
    let value = model.facts(class)?.value.as_ref()?;
    let is_boxed = member.result.class_name() == Some(class);
    if is_boxed {
        return None;
    }
    if !value.is_constructible {
        *shape = Shape::plain(ShapeKind::Object, shape.is_nullable);
        return None;
    }
    Some(Conversion::Value(class.replace('$', ".")))
}
