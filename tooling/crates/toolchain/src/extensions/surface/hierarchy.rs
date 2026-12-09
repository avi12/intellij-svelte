//! A base type and everything it extends, each with what its type variables stand for.

use std::collections::HashSet;
use std::sync::Arc;

use crate::extensions::jvm::kotlin_types::{
    kotlin_type, Arity, KotlinContext, TypeEnvironment, Unsupported,
};
use crate::extensions::jvm::signature::{ClassSignature, JvmType};
use crate::extensions::model::IndexedModel;
use crate::extensions::surface::erase::erase;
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

/// A type argument a supertype is extended with: its Kotlin text, and its JVM type when it says one.
pub(crate) type Argument = (String, Option<JvmType>);

/// What a type's type variables stand for, given the arguments it is extended with.
pub(crate) fn environment_of(
    model: &IndexedModel,
    position: usize,
    arguments: Vec<Argument>,
) -> Result<TypeEnvironment, SurfaceError> {
    let formals =
        signature_of(model, position)?.map_or(&[][..], |signature| signature.formals.as_slice());
    let mut arguments = arguments.into_iter();
    let mut entries = Vec::with_capacity(formals.len());
    let mut erasures = Vec::new();
    for formal in formals {
        let (text, jvm_type) = arguments
            .next()
            .unwrap_or_else(|| (ANY.to_owned(), formal.bounds.first().cloned()));
        entries.push((Arc::clone(&formal.name), text));
        erasures.extend(jvm_type.map(|jvm_type| (Arc::clone(&formal.name), jvm_type)));
    }
    Ok(TypeEnvironment::new(entries).erased_as(erasures))
}

/// The type arguments a generated class gives its base type.
#[derive(Debug, Default)]
pub(crate) struct BaseArguments {
    pub(crate) arguments: Vec<Argument>,
    /// The type parameters the class declares itself, for those with several bounds, which no one type spells.
    pub(crate) type_parameters: Vec<String>,
    pub(crate) constraints: Vec<String>,
}

/// Each type parameter's bound, or `Any`; fails for a bound that refers to its own parameter.
pub(crate) fn base_arguments(
    model: &IndexedModel,
    position: usize,
    arity: Arity<'_>,
) -> Result<BaseArguments, SurfaceError> {
    let mut base = BaseArguments::default();
    let Some(signature) = signature_of(model, position)? else {
        return Ok(base);
    };
    let empty = TypeEnvironment::default();
    let context = KotlinContext {
        environment: &empty,
        arity,
    };
    let owner = model
        .type_at(position)
        .map_or("", |model_type| model_type.name.as_str());
    for formal in &signature.formals {
        // `Object & PsiElement` is bounded by what is not `Object`
        let bounds: Vec<&JvmType> = formal
            .bounds
            .iter()
            .filter(|bound| bound.class_name() != Some("java.lang.Object"))
            .collect();
        let texts = bounds
            .iter()
            .map(|bound| kotlin_type(bound, context))
            .collect::<Result<Vec<_>, _>>()
            .map_err(|_| {
                SurfaceError::Unsupported(format!(
                    "{owner} has a type parameter {} whose bound refers to itself",
                    formal.name
                ))
            })?;
        let text = match texts.as_slice() {
            [] => ANY.to_owned(),
            [bound] => bound.clone(),
            several => {
                let name = formal.name.to_string();
                base.type_parameters.push(name.clone());
                base.constraints
                    .extend(several.iter().map(|bound| format!("{name} : {bound}")));
                name
            }
        };
        base.arguments
            .push((text, bounds.first().map(|&bound| bound.clone())));
    }
    Ok(base)
}

struct Walker<'m, 'a> {
    model: &'m IndexedModel,
    arity: Arity<'a>,
    seen: HashSet<&'m str>,
    visits: Vec<Visit>,
}

impl<'m> Walker<'m, '_> {
    fn parents(&self, visit: &Visit) -> Result<Vec<(&'m str, Vec<Argument>)>, SurfaceError> {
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
            let arguments = args
                .iter()
                .map(|argument| {
                    let Some(inner) = &argument.jvm_type else {
                        return Ok((ANY.to_owned(), None));
                    };
                    let erased = erase(inner, &[], &visit.environment);
                    Ok((kotlin_type(inner, context)?, Some(erased)))
                })
                .collect::<Result<Vec<_>, Unsupported>>()?;
            parents.push((&**name, arguments));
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
        for (name, arguments) in parents {
            let Some(position) = model.mapped_type(name) else {
                if MARKER_TYPES.contains(&name) {
                    continue;
                }
                return Err(SurfaceError::Unsupported(format!(
                    "{} extends {name}, a Java library type whose abstract methods the model does not list",
                    model_type.name
                )));
            };
            let environment = environment_of(model, position, arguments)?;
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
