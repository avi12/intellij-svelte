//! `COMMON_ATTRIBUTES` of `src/manifest/point-schema.ts`, read off its zod calls: `z.string()` or
//! `z.enum(Name)`, then `.min(n)` and `.optional()`.

use std::path::Path;

use indexmap::IndexMap;
use oxc::ast::ast::{Argument, CallExpression, Expression, ObjectPropertyKind, PropertyKey};

use crate::error::{Error, Result};
use crate::manifest::point_data::{Attribute, ValueType};
use crate::typescript::{Module, Parsed};

const SOURCE: &str = "src/manifest/point-schema.ts";
const CONSTANT: &str = "COMMON_ATTRIBUTES";
const ZOD: &str = "z";

/// The calls of a chain like `z.string().min(1)`, the innermost first.
fn chain<'a>(expression: &'a Expression<'a>) -> Option<Vec<(&'a str, &'a CallExpression<'a>)>> {
    let Expression::CallExpression(call) = expression else {
        return None;
    };
    let Expression::StaticMemberExpression(member) = &call.callee else {
        return None;
    };
    let method = member.property.name.as_str();
    let mut calls = match &member.object {
        Expression::Identifier(identifier) if identifier.name == ZOD => Vec::new(),
        object => chain(object)?,
    };
    calls.push((method, &**call));
    Some(calls)
}

fn read_attribute(
    program: &Parsed<'_, '_>,
    name: &str,
    value: &Expression<'_>,
) -> Result<Option<Attribute>> {
    let Some(calls) = chain(value) else {
        return Ok(None);
    };
    let mut attribute = Attribute {
        name: name.to_owned(),
        value_type: ValueType::String,
        values: None,
        min_length: None,
        is_required: true,
    };
    for (i_call, (method, call)) in calls.into_iter().enumerate() {
        let is_first = i_call == 0;
        match (method, call.arguments.first()) {
            ("string", None) if is_first => {}
            ("enum", Some(Argument::Identifier(values))) if is_first => {
                let constants = program.object(values.name.as_str())?.constants()?;
                attribute.values = Some(constants.into_iter().map(|found| found.value).collect());
            }
            ("min", Some(Argument::NumericLiteral(length))) if !is_first => {
                let digits = length.raw.and_then(|raw| raw.as_str().parse().ok());
                let Some(shortest) = digits else {
                    return Ok(None);
                };
                attribute.min_length = Some(shortest);
            }
            ("optional", None) if !is_first => attribute.is_required = false,
            _ => return Ok(None),
        }
    }
    Ok(Some(attribute))
}

fn read(program: &Parsed<'_, '_>) -> Result<IndexMap<String, Attribute>> {
    program
        .local_object(CONSTANT)?
        .properties
        .iter()
        .map(|property| {
            let unread = |name: &str| Error::CommonAttribute {
                file: SOURCE,
                name: name.to_owned(),
            };
            let ObjectPropertyKind::ObjectProperty(property) = property else {
                return Err(unread("..."));
            };
            let PropertyKey::StaticIdentifier(key) = &property.key else {
                return Err(unread("[computed]"));
            };
            let name = key.name.as_str();
            let attribute =
                read_attribute(program, name, &property.value)?.ok_or_else(|| unread(name))?;
            Ok((name.to_owned(), attribute))
        })
        .collect()
}

/// What every extension accepts, by name, in the order the source lists them.
pub(crate) fn attributes(root: &Path) -> Result<IndexMap<String, Attribute>> {
    Module::read(root, SOURCE)?.parse(read)
}
