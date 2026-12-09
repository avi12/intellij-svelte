//! The methods a generated class overrides, each with its answer's shape and how it waits.

use serde_json::Value;

use crate::extensions::model::IndexedModel;
use crate::extensions::plan::answer::{conversion_of, Conversion};
use crate::extensions::plan::PlanError;
use crate::extensions::policy::wait::{MethodPolicy, Wait, WaitOverride};
use crate::extensions::policy::{resolve_policy, substitute_for};
use crate::extensions::shape::adapters::Adapter;
use crate::extensions::shape::kotlin::kotlin_literal;
use crate::extensions::shape::{shape_of, Shape};
use crate::extensions::surface::exposed::Exposed;
use crate::extensions::surface::member::SurfaceMember;
use crate::extensions::surface::spelling::KotlinSpelling;
use crate::extensions::text::ordered::OrderedMap;

/// The key a method given as a function carries across JSON: `{ "$function": true }`.
const FUNCTION_MARKER: &str = "$function";

/// Whether a value of the extension file is a function (a method Node answers) rather than a constant.
fn is_function(value: &Value) -> bool {
    value
        .get(FUNCTION_MARKER)
        .is_some_and(|marker| marker == &Value::Bool(true))
}

/// One method the generated class overrides, with what decides how it waits.
#[derive(Debug)]
pub(crate) struct PlannedMethod<'s, 'm> {
    pub(crate) member: &'s SurfaceMember<'m>,
    pub(crate) kotlin: &'s KotlinSpelling,
    pub(crate) shape: Shape,
    pub(crate) policy: MethodPolicy,
    pub(crate) conversion: Option<Conversion>,
    /// The value written into the class, for a method the extension file gives as a constant.
    pub(crate) constant: Option<String>,
}

/// What the extension gives besides the model and the base type.
pub(crate) struct Given<'g> {
    pub(crate) implementation: &'g OrderedMap<Value>,
    pub(crate) waits: &'g OrderedMap<WaitOverride>,
    /// A real extension file: only its methods are overridden, and one it cannot answer is an error; else every
    /// method that can be answered is, which is how the catalog is proven.
    pub(crate) is_strict: bool,
    /// The type parameters the class declares itself.
    pub(crate) class_parameters: &'g [String],
}

fn plan_method<'s, 'm>(
    member: &'s SurfaceMember<'m>,
    model: &IndexedModel,
    value: Option<&Value>,
    override_wait: Option<&WaitOverride>,
    class_parameters: &[String],
) -> Result<Result<PlannedMethod<'s, 'm>, String>, PlanError> {
    let kotlin = match &member.kotlin {
        Ok(kotlin) => kotlin,
        Err(reason) => return Ok(Err(reason.clone())),
    };
    let mut shape = match shape_of(&member.result, member.is_result_nullable, model) {
        Ok(shape) => shape,
        Err(reason) => return Ok(Err(reason)),
    };
    let conversion = conversion_of(model, member, &mut shape, class_parameters);
    let is_constant = value.is_some_and(|given| !is_function(given));
    let mut policy = resolve_policy(member, &shape, is_constant, override_wait);
    let is_defaulted = policy
        .default_answer
        .as_deref()
        .is_some_and(|answer| answer != "null");
    if let (Some(conversion), true) = (&conversion, is_defaulted) {
        policy.default_answer = Some(conversion.default_answer().to_owned());
    }
    let is_constant_wait = policy.wait == Wait::Constant;
    let constant = if is_constant_wait {
        let literal =
            kotlin_literal(value.unwrap_or(&Value::Null), &shape).map_err(PlanError::Fatal)?;
        Some(match &conversion {
            Some(conversion) => conversion.constant(&literal),
            None => literal,
        })
    } else {
        None
    };
    Ok(Ok(PlannedMethod {
        member,
        kotlin,
        shape,
        policy,
        conversion,
        constant,
    }))
}

/// The methods a class overrides, or the reason the extension cannot be built.
pub(crate) fn plan_methods<'s, 'm>(
    model: &IndexedModel,
    base_type: &str,
    exposed: &Exposed<'s, 'm>,
    adapter: Option<&Adapter>,
    given: &Given<'_>,
) -> Result<Vec<PlannedMethod<'s, 'm>>, PlanError> {
    let implementation = given.implementation;
    let unknown: Vec<&str> = implementation
        .keys()
        .filter(|name| {
            exposed.get(name).is_none() && !adapter.is_some_and(|adapter| adapter.has_method(name))
        })
        .collect();
    if !unknown.is_empty() {
        let names: Vec<&str> = exposed.members.iter().map(|member| member.name).collect();
        return Err(PlanError::Refused(format!(
            "{} is not a method of {base_type}; its methods are {}",
            unknown.join(", "),
            names.join(", ")
        )));
    }
    let mut methods = Vec::new();
    for &member in &exposed.members {
        let name = member.name;
        let is_given = implementation.has(name) || !given.is_strict;
        let is_left_alone = !is_given && !member.is_abstract;
        if is_left_alone {
            continue;
        }
        if !is_given {
            return Err(PlanError::Refused(format!(
                "{name} must be implemented: {base_type} declares it abstract"
            )));
        }
        match plan_method(
            member,
            model,
            implementation.get(name),
            given.waits.get(name),
            given.class_parameters,
        )? {
            Ok(planned) => methods.push(planned),
            Err(reason) if given.is_strict || member.is_abstract => {
                let substitute = substitute_for(base_type, name, &reason);
                return Err(PlanError::Refused(format!(
                    "{name} cannot be answered from TypeScript: {reason}; use {substitute}"
                )));
            }
            Err(_) => {}
        }
    }
    let missing: Vec<&str> = adapter
        .map_or(&[][..], |adapter| adapter.methods)
        .iter()
        .filter(|method| method.is_required && !implementation.has(method.name))
        .map(|method| method.name)
        .collect();
    let is_missing_adapter_method = given.is_strict && !missing.is_empty();
    if is_missing_adapter_method {
        return Err(PlanError::Refused(format!(
            "{} must be implemented",
            missing.join(", ")
        )));
    }
    Ok(methods)
}
