//! What a generated class can say about a base type: its members across the
//! whole hierarchy, each with its types already written in Kotlin.

pub(crate) mod constructor;
mod erase;
pub(crate) mod exposed;
mod hierarchy;
pub(crate) mod member;
pub(crate) mod spelling;

use std::collections::{HashMap, HashSet};

use crate::extensions::jvm::kotlin_types::{
    kotlin_type, Arity, KotlinContext, TypeEnvironment, Unsupported,
};
use crate::extensions::model::IndexedModel;
use crate::metadata::TypeKind;
use hierarchy::{base_arguments, environment_of, visit_hierarchy, Visit};
use member::{accessor_of, describe_member, SurfaceMember};

const CONSTRUCTOR: &str = "<init>";
/// The platform's marker of what works in a project that has no index: an interface with no members.
pub(crate) const DUMB_AWARE: &str = "com.intellij.openapi.project.DumbAware";

/// Why a surface cannot be built: a hierarchy the generated class cannot extend, or a signature that cannot be read.
#[derive(Debug)]
pub(crate) enum SurfaceError {
    Unsupported(String),
    Malformed(String),
}

impl SurfaceError {
    /// The message, as `String(error)` gives it in the TypeScript build.
    pub(crate) fn message(&self) -> String {
        match self {
            Self::Unsupported(message) => message.clone(),
            Self::Malformed(message) => format!("Error: {message}"),
        }
    }
}

impl From<Unsupported> for SurfaceError {
    fn from(Unsupported(message): Unsupported) -> Self {
        Self::Unsupported(message)
    }
}

/// One parameter of a constructor of the base type.
#[derive(Debug)]
pub(crate) struct ConstructorParameter {
    /// The Kotlin text of its type.
    pub(crate) type_text: String,
    pub(crate) is_nullable: bool,
}

/// The members of a base type, and what its generated class must say to extend it.
#[derive(Debug)]
pub(crate) struct Surface<'m> {
    /// The base type with its type arguments, as the supertype clause writes it (`Base<Any>`).
    pub(crate) supertype: String,
    /// The type parameters the class declares itself, and their bounds.
    pub(crate) type_parameters: Vec<String>,
    pub(crate) constraints: Vec<String>,
    pub(crate) members: Vec<SurfaceMember<'m>>,
    /// The parameters of each constructor of the base type.
    pub(crate) constructors: Vec<Vec<ConstructorParameter>>,
    /// Whether the base type, or a type it extends, is marked as working in a project that has no index.
    pub(crate) is_dumb_aware: bool,
}

/// The JVM descriptor up to its `)`, as `slice(0, indexOf(")"))` cuts it.
fn parameter_part(descriptor: &str) -> &str {
    let end = descriptor.find(')').unwrap_or_else(|| {
        descriptor
            .char_indices()
            .last()
            .map_or(0, |(index, _)| index)
    });
    descriptor.get(..end).unwrap_or(descriptor)
}

/// A member's name and parameter types as Kotlin writes them where it is visited.
fn typed_key(
    model: &IndexedModel,
    (position, i_member): (usize, usize),
    context: KotlinContext<'_>,
) -> Option<String> {
    let name = &model.type_at(position)?.members.get(i_member)?.name;
    let signature = model.member_signature(position, i_member)?.as_ref().ok()?;
    let parameters = signature
        .parameters
        .iter()
        .map(|jvm_type| kotlin_type(jvm_type, context))
        .collect::<Result<Vec<_>, Unsupported>>()
        .ok()?;
    Some(format!("{name}({})", parameters.join(",")))
}

fn collect<'m>(
    model: &'m IndexedModel,
    visits: &[Visit],
    arity: Arity<'_>,
) -> Result<Vec<SurfaceMember<'m>>, SurfaceError> {
    let mut members: Vec<SurfaceMember<'m>> = Vec::new();
    let mut by_key: HashMap<String, usize> = HashMap::new();
    // A final method of a subclass keeps the one of its superclass, which it overrides, from being overridden again.
    let mut sealed: HashSet<String> = HashSet::new();
    // The same by the types the type variables stand for: a final `run(Profile)` seals its generic superclass's `run(T)`.
    let mut sealed_types: HashSet<String> = HashSet::new();
    let mut from_interface: HashSet<String> = HashSet::new();
    for visit in visits {
        let Some(model_type) = model.type_at(visit.position) else {
            continue;
        };
        let is_interface = model_type.kind == TypeKind::Interface;
        let context = KotlinContext {
            environment: &visit.environment,
            arity,
        };
        for (i_member, member) in model_type.members.iter().enumerate() {
            let mut key = String::with_capacity(member.name.len() + member.jvm_descriptor.len());
            key.push_str(&member.name);
            key.push_str(parameter_part(&member.jvm_descriptor));
            let is_final = member.is_final == Some(true);
            if is_final {
                sealed.insert(key.clone());
                sealed_types.extend(typed_key(model, (visit.position, i_member), context));
            }
            let is_sealed_by_type = !sealed_types.is_empty()
                && typed_key(model, (visit.position, i_member), context)
                    .is_some_and(|typed| sealed_types.contains(&typed));
            let is_hidden = member.is_static
                || is_final
                || member.name == CONSTRUCTOR
                // Identity is the object's own: an answer from Node would break every map that holds it
                || member.name == "equals"
                || member.name.contains('$')
                // Only a value class's mangling leaves a name Kotlin can still override
                || (member.name.contains('-') && member.kotlin.is_none())
                || sealed.contains(&key)
                || is_sealed_by_type;
            if is_hidden {
                continue;
            }
            let known = by_key.get(&key).copied();
            // A class's own method implements an interface's abstract one, but not an abstract one the class redeclares.
            let is_implemented_by_a_class = known
                .and_then(|slot| members.get(slot))
                .is_some_and(|known| known.is_abstract)
                && from_interface.contains(&key)
                && !member.is_abstract
                && !is_interface;
            let is_kept = known.is_some() && !is_implemented_by_a_class;
            if is_kept {
                // A Java type that redeclares a Kotlin accessor still overrides the property
                if let Some(slot) = known.and_then(|slot| members.get_mut(slot)) {
                    slot.accessor = slot.accessor.or_else(|| accessor_of(member));
                }
                continue;
            }
            let signature = match model.member_signature(visit.position, i_member) {
                Some(Ok(signature)) => signature,
                Some(Err(error)) => return Err(SurfaceError::Malformed(error.clone())),
                None => continue,
            };
            let described = describe_member(model, member, signature, &model_type.name, context);
            if is_interface {
                from_interface.insert(key.clone());
            } else {
                from_interface.remove(&key);
            }
            if let Some(slot) = known.and_then(|slot| members.get_mut(slot)) {
                *slot = described;
            } else {
                by_key.insert(key, members.len());
                members.push(described);
            }
        }
    }
    Ok(members)
}

fn constructors_of(
    model: &IndexedModel,
    position: usize,
    context: KotlinContext<'_>,
) -> Result<Vec<Vec<ConstructorParameter>>, SurfaceError> {
    let Some(base) = model.type_at(position) else {
        return Ok(Vec::new());
    };
    let mut constructors = Vec::new();
    for (i_member, member) in base.members.iter().enumerate() {
        let is_constructor = member.name == CONSTRUCTOR;
        if !is_constructor {
            continue;
        }
        let signature = match model.member_signature(position, i_member) {
            Some(Ok(signature)) => signature,
            Some(Err(error)) => return Err(SurfaceError::Malformed(error.clone())),
            None => continue,
        };
        let parameters = signature
            .parameters
            .iter()
            .enumerate()
            .map(|(slot, jvm_type)| {
                Ok(ConstructorParameter {
                    type_text: kotlin_type(jvm_type, context)?,
                    is_nullable: member.is_parameter_nullable(slot),
                })
            })
            .collect::<Result<Vec<_>, Unsupported>>()?;
        constructors.push(parameters);
    }
    Ok(constructors)
}

/// The members of a base type across its whole hierarchy, the supertype clause and the constructors; fails when the
/// hierarchy cannot be extended (a recursive bound, a Java library supertype) or a signature cannot be read.
pub(crate) fn build_surface<'m>(
    model: &'m IndexedModel,
    base_type: &str,
) -> Result<Surface<'m>, SurfaceError> {
    let position = model.mapped_type(base_type).ok_or_else(|| {
        SurfaceError::Unsupported(format!("{base_type} is not in the metadata model"))
    })?;
    if let Some(error) = &model.malformed {
        return Err(SurfaceError::Malformed(error.clone()));
    }
    let arity = |name: &str| model.arity(name);
    let base = base_arguments(model, position, &arity)?;
    let mut supertype = base_type.replace('$', ".");
    if !base.arguments.is_empty() {
        let texts: Vec<&str> = base
            .arguments
            .iter()
            .map(|(text, _)| text.as_str())
            .collect();
        supertype.push('<');
        supertype.push_str(&texts.join(", "));
        supertype.push('>');
    }
    let environment = environment_of(model, position, base.arguments)?;
    let visits = visit_hierarchy(
        model,
        Visit {
            position,
            environment,
        },
        &arity,
    )?;
    let members = collect(model, &visits, &arity)?;
    let start_environment = visits.first().map(|visit| &visit.environment);
    let empty = TypeEnvironment::default();
    let context = KotlinContext {
        environment: start_environment.unwrap_or(&empty),
        arity: &arity,
    };
    Ok(Surface {
        supertype,
        type_parameters: base.type_parameters,
        constraints: base.constraints,
        members,
        constructors: constructors_of(model, position, context)?,
        is_dumb_aware: visits
            .iter()
            .filter_map(|visit| model.type_at(visit.position))
            .any(|visited| visited.name == DUMB_AWARE),
    })
}
