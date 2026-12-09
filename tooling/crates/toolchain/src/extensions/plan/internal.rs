//! Whether a generated class names a Kotlin `internal` declaration, which only a file that asks may.

use crate::extensions::jvm::signature::JvmType;
use crate::extensions::model::IndexedModel;
use crate::extensions::plan::methods::PlannedMethod;

fn class_names<'t>(jvm_type: &'t JvmType, into: &mut Vec<&'t str>) {
    match jvm_type {
        JvmType::Class { name, args } => {
            into.push(name);
            for inner in args
                .iter()
                .filter_map(|argument| argument.jvm_type.as_ref())
            {
                class_names(inner, into);
            }
        }
        JvmType::Array { element } => class_names(element, into),
        JvmType::Primitive { .. } | JvmType::Variable { .. } | JvmType::Spelled { .. } => {}
    }
}

/// Whether the base type or a type of an override is Kotlin `internal`.
pub(crate) fn uses_internal(
    model: &IndexedModel,
    base_type: &str,
    methods: &[PlannedMethod<'_, '_>],
) -> bool {
    let mut names = vec![base_type];
    for method in methods {
        let member = method.member;
        match member.declared {
            Some(declared) => {
                for input in declared.inputs() {
                    input.class_names(&mut names);
                }
                declared.result.class_names(&mut names);
            }
            None => {
                for jvm_type in member.parameters.iter().chain([&member.result]) {
                    class_names(jvm_type, &mut names);
                }
            }
        }
    }
    names
        .iter()
        .any(|name| model.facts(name).is_some_and(|facts| facts.is_internal))
}
