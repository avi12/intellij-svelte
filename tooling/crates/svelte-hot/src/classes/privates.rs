//! Private names become symbols of the module and class, so a later version's method reads an
//! earlier instance. A method, and all that is static, is a member with that symbol for a name. A
//! field of an instance is an accessor of the prototype with it, and its value is kept beside the
//! instance: a private field is no property, so nothing lists it and a frozen instance has it too.

use oxc::ast::ast::{
    ClassBody, ClassElement, MethodDefinition, PrivateFieldExpression, PrivateInExpression,
    PropertyDefinition, PropertyKey,
};
use oxc::ast_visit::{walk, Visit};
use oxc::span::{GetSpan, Span};

use crate::classes::edits::Edits;
use crate::classes::literal::symbol_of;
use crate::classes::HELD;

struct Private<'a> {
    name: &'a str,
    /// The constant that holds its symbol.
    constant: String,
    /// The expression that makes the symbol.
    symbol: String,
    /// Whether it is a field of each instance.
    is_held: bool,
}

/// The private names of a class, in the order declared.
#[derive(Default)]
pub(super) struct Privates<'a>(Vec<Private<'a>>);

impl Privates<'_> {
    /// The constant of a private name.
    pub(super) fn get(&self, name: &str) -> Option<&str> {
        let found = self.0.iter().find(|private| private.name == name);
        found.map(|private| private.constant.as_str())
    }

    /// What a unit says it sets: `#`, then the symbol's expression, which the registry reads at
    /// run time, where the constant is out of its reach.
    pub(super) fn unit_name(&self, name: &str) -> Option<String> {
        let found = self.0.iter().find(|private| private.name == name);
        found.map(|private| format!("#{}", private.symbol))
    }

    /// The accessors that read and write the fields of an instance, on one line.
    pub(super) fn accessors(&self) -> String {
        let fields = self.0.iter().filter(|private| private.is_held);
        let access = |private: &Private<'_>| {
            let own = format!("{HELD}(this)[{}]", private.constant);
            let constant = &private.constant;
            format!("get [{constant}]() {{ return {own}; }} set [{constant}]($$value) {{ {own} = $$value; }} ")
        };
        fields.map(access).collect()
    }

    /// The declarations of the constants, on one line.
    pub(super) fn declarations(&self) -> String {
        let declare =
            |private: &Private<'_>| format!("const {} = {};", private.constant, private.symbol);
        self.0.iter().map(declare).collect()
    }
}

/// The key of a member, when it has one, and whether it is a field of each instance.
fn key_of<'b, 'a>(member: &'b ClassElement<'a>) -> Option<(&'b PropertyKey<'a>, bool)> {
    match member {
        ClassElement::PropertyDefinition(property) => Some((&property.key, !property.r#static)),
        ClassElement::MethodDefinition(method) => Some((&method.key, false)),
        _ => None,
    }
}

/// Rewrites every private name of the class, in its declarations and uses, to its symbol.
pub(super) fn open_privates<'a>(
    edits: &mut Edits<'_>,
    (class, key): (&str, &str),
    body: &ClassBody<'a>,
) -> serde_json::Result<Privates<'a>> {
    let mut privates = Privates::default();
    for member in &body.body {
        let Some((PropertyKey::PrivateIdentifier(private), is_held)) = key_of(member) else {
            continue;
        };
        let name = private.name.as_str();
        // A getter and a setter share one
        if privates.get(name).is_none() {
            let constant = format!("$$private${class}${name}");
            let symbol = symbol_of(&format!("{key}#{name}"))?;
            privates.0.push(Private {
                name,
                constant,
                symbol,
                is_held,
            });
        }
    }
    let mut opener = Opener {
        edits,
        privates: &privates,
    };
    opener.visit_class_body(body);
    Ok(privates)
}

struct Opener<'o, 's, 'a> {
    edits: &'o mut Edits<'s>,
    privates: &'o Privates<'a>,
}

impl Opener<'_, '_, '_> {
    /// Makes the name of a declared member a computed one.
    fn declaration(&mut self, member: Span, key: &PropertyKey<'_>) {
        let PropertyKey::PrivateIdentifier(private) = key else {
            return;
        };
        let Some(constant) = self.privates.get(private.name.as_str()) else {
            return;
        };
        self.edits.replace(key.span(), format!("[{constant}]"));
        // A computed name right after a field with a value would read as an index of it
        self.edits.append_left(member.start, ";");
    }
}

impl<'a> Visit<'a> for Opener<'_, '_, '_> {
    fn visit_private_field_expression(&mut self, expression: &PrivateFieldExpression<'a>) {
        walk::walk_private_field_expression(self, expression);
        let Some(constant) = self.privates.get(expression.field.name.as_str()) else {
            return;
        };
        let (operator, chain) = if expression.optional {
            ("?.", "?.")
        } else {
            (".", "")
        };
        let end = expression.field.span.end;
        let after_object = Span::new(expression.object.span().end, end);
        let found = self.edits.original(after_object).find(operator);
        let Some(offset) = found.and_then(|found| u32::try_from(found).ok()) else {
            return;
        };
        let access = Span::new(after_object.start + offset, end);
        self.edits.replace(access, format!("{chain}[{constant}]"));
    }

    fn visit_private_in_expression(&mut self, expression: &PrivateInExpression<'a>) {
        walk::walk_private_in_expression(self, expression);
        let Some(constant) = self.privates.get(expression.left.name.as_str()) else {
            return;
        };
        self.edits
            .replace(expression.left.span, constant.to_owned());
    }

    fn visit_property_definition(&mut self, property: &PropertyDefinition<'a>) {
        walk::walk_property_definition(self, property);
        if property.r#static {
            self.declaration(property.span, &property.key);
        }
    }

    fn visit_method_definition(&mut self, method: &MethodDefinition<'a>) {
        walk::walk_method_definition(self, method);
        self.declaration(method.span, &method.key);
    }
}
