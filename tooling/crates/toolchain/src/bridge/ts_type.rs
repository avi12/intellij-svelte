//! A type of a member as a plugin sees it: numbers, strings and booleans by value, lists as arrays,
//! maps as `Map`, enums as the name of the constant, a class with typings by its interface, any
//! other class as an opaque handle.

use std::collections::HashSet;

use crate::bridge::select::{Covered, CoveredClass};
use crate::extensions::jvm::signature::{JvmType, TypeArgument};
use crate::javascript::value::quoted;

const BOXED_NUMBERS: [&str; 7] = [
    "java.lang.Byte",
    "java.lang.Short",
    "java.lang.Integer",
    "java.lang.Long",
    "java.lang.Float",
    "java.lang.Double",
    "java.lang.Number",
];
const TEXT: [&str; 3] = [
    "java.lang.String",
    "java.lang.CharSequence",
    "java.lang.Character",
];
const SEQUENCES: [&str; 5] = [
    "java.util.List",
    "java.util.Collection",
    "java.util.Set",
    "java.lang.Iterable",
    "java.util.ArrayList",
];
const MAPS: [&str; 3] = [
    "java.util.Map",
    "java.util.HashMap",
    "java.util.LinkedHashMap",
];
const UNKNOWN: &str = "unknown";

/// What rendering a type needs to know about the classes of the model.
#[derive(Clone, Copy)]
pub(crate) struct Classes<'a, 'm> {
    /// The classes that get typings here.
    pub(crate) own: &'a Covered<'m>,
    /// The ones whose typings live elsewhere.
    pub(crate) external: &'a Covered<'m>,
    /// The enums, which cross as constant names.
    pub(crate) enums: &'a HashSet<&'m str>,
}

/// A class a rendered text names, which its module imports.
#[derive(Clone, Copy)]
pub(crate) struct Reference<'a, 'm> {
    pub(crate) target: &'a CoveredClass<'m>,
    pub(crate) is_external: bool,
}

impl<'a, 'm> Classes<'a, 'm> {
    pub(crate) fn find(&self, name: &str) -> Option<Reference<'a, 'm>> {
        if let Some(target) = self.own.get(name) {
            return Some(Reference {
                target,
                is_external: false,
            });
        }
        self.external.get(name).map(|target| Reference {
            target,
            is_external: true,
        })
    }
}

/// Renders types, keeping every class it names in the order it meets them.
pub(crate) struct Renderer<'a, 'm> {
    classes: Classes<'a, 'm>,
    pub(crate) references: Vec<Reference<'a, 'm>>,
}

impl<'a, 'm> Renderer<'a, 'm> {
    pub(crate) fn new(classes: Classes<'a, 'm>) -> Self {
        Self {
            classes,
            references: Vec::new(),
        }
    }

    /// TypeScript source for a type; a parameter may be read-only.
    pub(crate) fn render(&mut self, jvm_type: &JvmType, is_parameter: bool) -> String {
        match jvm_type {
            JvmType::Primitive { code } => primitive(*code).to_owned(),
            JvmType::Array { element } => {
                let element = self.render(element, is_parameter);
                array(&element, is_parameter)
            }
            JvmType::Class { name, args } => self.class(name, args, is_parameter),
            JvmType::Variable { .. } | JvmType::Spelled { .. } => UNKNOWN.to_owned(),
        }
    }

    fn argument(&mut self, argument: Option<&TypeArgument>, is_parameter: bool) -> String {
        argument
            .and_then(|argument| argument.jvm_type.as_ref())
            .map_or_else(
                || UNKNOWN.to_owned(),
                |found| self.render(found, is_parameter),
            )
    }

    fn class(&mut self, name: &str, args: &[TypeArgument], is_parameter: bool) -> String {
        if TEXT.contains(&name) {
            return "string".to_owned();
        }
        if BOXED_NUMBERS.contains(&name) {
            return "number".to_owned();
        }
        let is_boxed_boolean = name == "java.lang.Boolean";
        if is_boxed_boolean {
            return "boolean".to_owned();
        }
        let is_any_object = name == "java.lang.Object";
        if is_any_object {
            return UNKNOWN.to_owned();
        }
        if SEQUENCES.contains(&name) {
            let element = self.argument(args.first(), is_parameter);
            return array(&element, is_parameter);
        }
        if MAPS.contains(&name) {
            let key = self.argument(args.first(), is_parameter);
            let value = self.argument(args.get(1), is_parameter);
            return format!("Map<{key}, {value}>");
        }
        if self.classes.enums.contains(name) {
            return "string".to_owned();
        }
        let Some(reference) = self.classes.find(name) else {
            return format!("JavaObject<{}>", quoted(name));
        };
        self.references.push(reference);
        reference.target.identifier.clone()
    }
}

fn array(element: &str, is_parameter: bool) -> String {
    let readonly = if is_parameter { "readonly " } else { "" };
    format!("{readonly}({element})[]")
}

fn primitive(code: char) -> &'static str {
    match code {
        'Z' => "boolean",
        'C' => "string",
        'V' => "void",
        _ => "number",
    }
}
