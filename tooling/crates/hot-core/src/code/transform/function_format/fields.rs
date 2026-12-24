//! The copies of a class's field initializers that give a living instance the fields it lacks.

use std::fmt::Write as _;

use oxc::ast::ast::{
    Class, ClassElement, Expression, Function, PrivateIdentifier, PropertyDefinition, StaticBlock,
    Super,
};
use oxc::ast_visit::{walk, Visit};
use oxc::span::GetSpan;
use oxc::syntax::scope::ScopeFlags;

use crate::code::naming::name_around;
use crate::code::transform::function_format::quoted;
use crate::code::transform::{splice_within, Edit};

/// Whether an initializer only works inside its class: it names a `#private` member, or the class's
/// own `super`. A name of a nested class counts too, as it may be the outer one's.
#[derive(Default)]
struct ClassBound {
    /// How many functions and nested classes, which may have a `super` of their own, are around.
    depth: usize,
    is_bound: bool,
}

impl ClassBound {
    fn holds(expression: &Expression<'_>) -> bool {
        let mut visitor = Self::default();
        visitor.visit_expression(expression);
        visitor.is_bound
    }
}

impl<'a> Visit<'a> for ClassBound {
    fn visit_private_identifier(&mut self, _: &PrivateIdentifier<'a>) {
        self.is_bound = true;
    }

    fn visit_super(&mut self, _: &Super) {
        self.is_bound |= self.depth == 0;
    }

    fn visit_function(&mut self, function: &Function<'a>, flags: ScopeFlags) {
        self.depth += 1;
        walk::walk_function(self, function, flags);
        self.depth -= 1;
    }

    fn visit_property_definition(&mut self, property: &PropertyDefinition<'a>) {
        self.visit_property_key(&property.key);
        self.depth += 1;
        if let Some(value) = &property.value {
            self.visit_expression(value);
        }
        self.depth -= 1;
    }

    fn visit_static_block(&mut self, block: &StaticBlock<'a>) {
        self.depth += 1;
        walk::walk_static_block(self, block);
        self.depth -= 1;
    }
}

/// The statements that give `instance` each public field it lacks, from the class's own initializers
/// with the `edits` made in them, which are sorted. A field with a computed key, and one whose
/// initializer only works in the class, is left out. None when a field is not where the source is.
pub(super) fn fills(
    source: &str,
    class: &Class<'_>,
    edits: &[Edit],
    instance: &str,
) -> Option<String> {
    let mut text = String::new();
    for element in &class.body.body {
        let ClassElement::PropertyDefinition(property) = element else {
            continue;
        };
        let is_instance_field = !property.r#static && !property.declare;
        if !is_instance_field {
            continue;
        }
        let name = property.key.static_name();
        let Some(name) = name.as_ref().and_then(|name| name.as_str()) else {
            continue;
        };
        let key = quoted(name);
        let value = match &property.value {
            Some(expression) if ClassBound::holds(expression) => continue,
            Some(expression) => {
                let (before, after) = name_around(expression, name);
                let written = splice_within(source, expression.span(), edits)?;
                format!("({before}{written}{after})")
            }
            None => "undefined".to_owned(),
        };
        // `this` in the initializer is the instance, as it is while a field is initialized. Writing to
        // a `String` cannot fail
        let _ = write!(
            text,
            "if(!({key} in {instance})){{{instance}[{key}]=(function(){{return {value};}}).call({instance});}}"
        );
    }
    Some(text)
}
