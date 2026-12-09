//! A JVM type with its type variables replaced by what they stand for, which shapes and TypeScript types read.

use std::sync::Arc;

use crate::extensions::jvm::kotlin_types::TypeEnvironment;
use crate::extensions::jvm::signature::{FormalParameter, JvmType, TypeArgument};

const OBJECT: &str = "java.lang.Object";
/// How far a bound that names another variable is followed.
const DEPTH: usize = 4;

fn object() -> JvmType {
    JvmType::Class {
        name: Arc::from(OBJECT),
        args: Vec::new(),
    }
}

fn bound_of(name: &str, formals: &[FormalParameter], depth: usize) -> Option<JvmType> {
    let formal = formals.iter().find(|formal| &*formal.name == name)?;
    Some(match formal.bounds.first() {
        Some(JvmType::Class { name, .. }) => JvmType::Class {
            name: Arc::clone(name),
            args: Vec::new(),
        },
        Some(JvmType::Variable { name }) if depth > 0 => {
            bound_of(name, formals, depth - 1).unwrap_or_else(object)
        }
        _ => object(),
    })
}

/// A method's own variables (`formals`) become their bound, a class's what the environment says.
pub(crate) fn erase(
    jvm_type: &JvmType,
    formals: &[FormalParameter],
    environment: &TypeEnvironment,
) -> JvmType {
    match jvm_type {
        JvmType::Primitive { .. } | JvmType::Spelled { .. } => jvm_type.clone(),
        JvmType::Variable { name } => bound_of(name, formals, DEPTH)
            .or_else(|| environment.erasure(name).cloned())
            .unwrap_or_else(object),
        JvmType::Array { element } => JvmType::Array {
            element: Box::new(erase(element, formals, environment)),
        },
        JvmType::Class { name, args } => JvmType::Class {
            name: Arc::clone(name),
            args: args
                .iter()
                .map(|argument| TypeArgument {
                    variance: argument.variance,
                    jvm_type: argument
                        .jvm_type
                        .as_ref()
                        .map(|inner| erase(inner, formals, environment)),
                })
                .collect(),
        },
    }
}
