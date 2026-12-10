//! A member written in Kotlin: from what Kotlin declares when the type is Kotlin's, else from the JVM signature.

use std::borrow::Cow;
use std::sync::Arc;

use crate::extensions::jvm::declared::{write_declared_type, KotlinMember, KotlinType};
use crate::extensions::jvm::kotlin_types::{
    is_function_type, kotlin_type, KotlinContext, TypeEnvironment, Unsupported,
};
use crate::extensions::jvm::signature::{FormalParameter, JvmType};
use crate::extensions::model::IndexedModel;
use crate::metadata::ModelMember;

const NULLABLE_ANY: &str = "Any?";

/// The Kotlin text of what a generated override declares.
#[derive(Debug, Default)]
pub(crate) struct KotlinSpelling {
    /// `T : Bound` of each type parameter of a generic method.
    pub(crate) type_parameters: Vec<String>,
    /// The bounds of the type parameters that have several.
    pub(crate) constraints: Vec<String>,
    /// Whether the first parameter is the receiver of an extension.
    pub(crate) has_receiver: bool,
    /// Each parameter's type with its `?`.
    pub(crate) parameters: Vec<String>,
    /// What a call sends instead of a parameter: what a value class wraps.
    pub(crate) unwrapped: Vec<Option<String>>,
    pub(crate) result: String,
}

impl KotlinSpelling {
    fn add_type_parameter(&mut self, name: &str, bounds: &[String]) {
        match bounds {
            [] => self
                .type_parameters
                .push(format!("{name} : {NULLABLE_ANY}")),
            [bound] => self.type_parameters.push(format!("{name} : {bound}")),
            several => {
                self.type_parameters.push(name.to_owned());
                self.constraints
                    .extend(several.iter().map(|bound| format!("{name} : {bound}")));
            }
        }
    }
}

/// The JVM types of a member, the continuation of a suspend method left out.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Typed<'t> {
    pub(crate) parameters: &'t [JvmType],
    pub(crate) result: &'t JvmType,
    pub(crate) is_result_nullable: bool,
}

fn own_environment(
    context: KotlinContext<'_>,
    names: impl Iterator<Item = Arc<str>>,
) -> TypeEnvironment {
    context
        .environment
        .with(names.map(|name| (name.to_string(), name)))
}

fn declared_text(declared: &KotlinType, context: KotlinContext<'_>) -> Result<String, Unsupported> {
    let mut out = String::new();
    write_declared_type(&mut out, declared, context)?;
    Ok(out)
}

/// What a call sends for a value class the JVM passes unwrapped: its public property.
fn unwrapped(model: &IndexedModel, declared: &KotlinType, index: usize) -> Option<String> {
    let facts = model.facts(declared.class_name.as_deref()?)?;
    let property = facts.value.as_ref()?.property.as_deref()?;
    let access = if declared.is_nullable { "?." } else { "." };
    Some(format!("p{index}{access}{property}"))
}

fn from_declared(
    model: &IndexedModel,
    declared: &KotlinMember,
    context: KotlinContext<'_>,
) -> Result<KotlinSpelling, Unsupported> {
    let names = declared
        .type_parameters
        .iter()
        .map(|parameter| Arc::from(parameter.name.as_str()));
    let environment = own_environment(context, names);
    let context = KotlinContext {
        environment: &environment,
        arity: context.arity,
    };
    let mut spelling = KotlinSpelling {
        has_receiver: declared.receiver.is_some(),
        result: declared_text(&declared.result, context)?,
        ..KotlinSpelling::default()
    };
    for parameter in &declared.type_parameters {
        let bounds = parameter
            .bounds
            .iter()
            .map(|bound| declared_text(bound, context))
            .collect::<Result<Vec<_>, _>>()?;
        spelling.add_type_parameter(&parameter.name, &bounds);
    }
    for (i_input, input) in declared.inputs().enumerate() {
        spelling.parameters.push(declared_text(input, context)?);
        spelling.unwrapped.push(unwrapped(model, input, i_input));
    }
    Ok(spelling)
}

fn nullable_text(
    jvm_type: &JvmType,
    is_nullable: bool,
    context: KotlinContext<'_>,
) -> Result<String, Unsupported> {
    let text = kotlin_type(jvm_type, context)?;
    let is_marked = is_nullable && !matches!(jvm_type, JvmType::Primitive { .. });
    if !is_marked {
        return Ok(text);
    }
    let is_function = jvm_type.class_name().is_some_and(is_function_type);
    Ok(if is_function {
        format!("({text})?")
    } else {
        format!("{text}?")
    })
}

/// The type with `?` on the arguments marked nullable, each written ahead as a variable of that spelling.
fn with_nullable_arguments<'t>(
    jvm_type: &'t JvmType,
    marked: &[usize],
    context: KotlinContext<'_>,
) -> Result<Cow<'t, JvmType>, Unsupported> {
    let JvmType::Class { name, args } = jvm_type else {
        return Ok(Cow::Borrowed(jvm_type));
    };
    if marked.is_empty() {
        return Ok(Cow::Borrowed(jvm_type));
    }
    let mut args = args.clone();
    for (i_argument, argument) in args.iter_mut().enumerate() {
        let Some(inner) = argument
            .jvm_type
            .as_ref()
            .filter(|_| marked.contains(&i_argument))
        else {
            continue;
        };
        argument.jvm_type = Some(JvmType::Spelled {
            text: format!("{}?", kotlin_type(inner, context)?),
        });
    }
    Ok(Cow::Owned(JvmType::Class {
        name: Arc::clone(name),
        args,
    }))
}

fn from_signature(
    member: &ModelMember,
    formals: &[FormalParameter],
    typed: Typed<'_>,
    context: KotlinContext<'_>,
) -> Result<KotlinSpelling, Unsupported> {
    let names = formals.iter().map(|formal| Arc::clone(&formal.name));
    let environment = own_environment(context, names);
    let context = KotlinContext {
        environment: &environment,
        arity: context.arity,
    };
    let mut spelling = KotlinSpelling {
        result: nullable_text(typed.result, typed.is_result_nullable, context)?,
        unwrapped: vec![None; typed.parameters.len()],
        ..KotlinSpelling::default()
    };
    for formal in formals {
        let bounds = formal
            .bounds
            .iter()
            .filter(|bound| bound.class_name() != Some("java.lang.Object"))
            .map(|bound| kotlin_type(bound, context))
            .collect::<Result<Vec<_>, _>>()?;
        spelling.add_type_parameter(&formal.name, &bounds);
    }
    for (i_parameter, jvm_type) in typed.parameters.iter().enumerate() {
        let is_nullable = member.is_parameter_nullable(i_parameter);
        let marked = member
            .parameters
            .get(i_parameter)
            .map_or(&[][..], |parameter| parameter.nullable_arguments.as_slice());
        let jvm_type = with_nullable_arguments(jvm_type, marked, context)?;
        spelling
            .parameters
            .push(nullable_text(&jvm_type, is_nullable, context)?);
    }
    Ok(spelling)
}

/// Writes a member's declaration.
pub(crate) fn spell(
    model: &IndexedModel,
    member: &ModelMember,
    formals: &[FormalParameter],
    typed: Typed<'_>,
    context: KotlinContext<'_>,
) -> Result<KotlinSpelling, Unsupported> {
    match &member.kotlin {
        Some(declared) => from_declared(model, declared, context),
        None => from_signature(member, formals, typed, context),
    }
}
