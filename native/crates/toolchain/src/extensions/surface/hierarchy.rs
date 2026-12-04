//! A base type and everything it extends, each with what its type variables stand for.

use std::collections::HashSet;
use std::sync::Arc;

use crate::extensions::jvm::kotlin_types::{
    kotlin_type, no_arity, Arity, KotlinContext, TypeEnvironment, Unsupported,
};
use crate::extensions::jvm::signature::{ClassSignature, JvmType};
use crate::extensions::model::IndexedModel;
use crate::extensions::surface::SurfaceError;

/// Types that carry no abstract member a generated class would have to implement.
const MARKER_TYPES: [&str; 3] = [
    "java.lang.Object",
    "java.util.EventListener",
    "java.lang.Cloneable",
];
const ANY: &str = "Any";

/// A type of the hierarchy, by its position in the model, with what its type variables stand for.
#[derive(Debug)]
pub(crate) struct Visit {
    pub(crate) position: usize,
    pub(crate) environment: TypeEnvironment,
}

/// The class signature of the type at a position: none when it has none, an error when it cannot be read.
fn signature_of(
    model: &IndexedModel,
    position: usize,
) -> Result<Option<&ClassSignature>, SurfaceError> {
    match model.class_signature(position) {
        None => Ok(None),
        Some(Ok(signature)) => Ok(Some(signature)),
        Some(Err(error)) => Err(SurfaceError::Malformed(error.clone())),
    }
}

/// What a type's type variables stand for, given the Kotlin text of the arguments it is extended with.
pub(crate) fn environment_of(
    model: &IndexedModel,
    position: usize,
    texts: Vec<String>,
) -> Result<TypeEnvironment, SurfaceError> {
    let formals =
        signature_of(model, position)?.map_or(&[][..], |signature| signature.formals.as_slice());
    let mut texts = texts.into_iter();
    Ok(TypeEnvironment::new(
        formals
            .iter()
            .map(|formal| {
                (
                    Arc::clone(&formal.name),
                    texts.next().unwrap_or_else(|| ANY.to_owned()),
                )
            })
            .collect(),
    ))
}

/// The type arguments a generated class gives its base type: each type parameter's bound, or `Any`; fails for a
/// bound that refers to its own parameter.
pub(crate) fn bound_texts(
    model: &IndexedModel,
    position: usize,
) -> Result<Vec<String>, SurfaceError> {
    let Some(signature) = signature_of(model, position)? else {
        return Ok(Vec::new());
    };
    let empty = TypeEnvironment::default();
    let context = KotlinContext {
        environment: &empty,
        arity: &no_arity,
    };
    signature
        .formals
        .iter()
        .map(|formal| match formal.bounds.first() {
            None => Ok(ANY.to_owned()),
            Some(bound) if bound.class_name() == Some("java.lang.Object") => Ok(ANY.to_owned()),
            Some(bound) => kotlin_type(bound, context).map_err(|_| {
                let owner = model
                    .type_at(position)
                    .map_or("", |model_type| model_type.name.as_str());
                SurfaceError::Unsupported(format!(
                    "{owner} has a type parameter {} whose bound refers to itself",
                    formal.name
                ))
            }),
        })
        .collect()
}

struct Walker<'m, 'a> {
    model: &'m IndexedModel,
    arity: Arity<'a>,
    seen: HashSet<&'m str>,
    visits: Vec<Visit>,
}

impl<'m> Walker<'m, '_> {
    fn parents(&self, visit: &Visit) -> Result<Vec<(&'m str, Vec<String>)>, SurfaceError> {
        let model = self.model;
        let Some(model_type) = model.type_at(visit.position) else {
            return Ok(Vec::new());
        };
        let Some(signature) = signature_of(model, visit.position)? else {
            return Ok(model_type
                .super_types
                .iter()
                .map(|name| (name.as_str(), Vec::new()))
                .collect());
        };
        let context = KotlinContext {
            environment: &visit.environment,
            arity: self.arity,
        };
        let mut parents = Vec::with_capacity(signature.super_types.len());
        for parent in &signature.super_types {
            let JvmType::Class { name, args } = parent else {
                continue;
            };
            let texts = args
                .iter()
                .map(|argument| {
                    argument
                        .jvm_type
                        .as_ref()
                        .map_or_else(|| Ok(ANY.to_owned()), |inner| kotlin_type(inner, context))
                })
                .collect::<Result<Vec<_>, Unsupported>>()?;
            parents.push((&**name, texts));
        }
        Ok(parents)
    }

    fn walk(&mut self, visit: Visit) -> Result<(), SurfaceError> {
        let model = self.model;
        let Some(model_type) = model.type_at(visit.position) else {
            return Ok(());
        };
        if !self.seen.insert(model_type.name.as_str()) {
            return Ok(());
        }
        let parents = self.parents(&visit)?;
        self.visits.push(visit);
        for (name, texts) in parents {
            let Some(position) = model.mapped_type(name) else {
                if MARKER_TYPES.contains(&name) {
                    continue;
                }
                return Err(SurfaceError::Unsupported(format!(
                    "{} extends {name}, a Java library type whose abstract methods the model does not list",
                    model_type.name
                )));
            };
            let environment = environment_of(model, position, texts)?;
            self.walk(Visit {
                position,
                environment,
            })?;
        }
        Ok(())
    }
}

/// Walks a type and everything it extends, superclass first, each with what its type variables stand for; fails
/// for a Java library supertype the model lacks.
pub(crate) fn visit_hierarchy(
    model: &IndexedModel,
    start: Visit,
    arity: Arity<'_>,
) -> Result<Vec<Visit>, SurfaceError> {
    let mut walker = Walker {
        model,
        arity,
        seen: HashSet::new(),
        visits: Vec::new(),
    };
    walker.walk(start)?;
    Ok(walker.visits)
}
