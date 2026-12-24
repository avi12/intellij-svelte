//! What the rewrite asks of a part of a class: whether it reaches for `super`, returns, or is only
//! a value.

use oxc::ast::ast::{
    ArrayExpressionElement, ArrowFunctionExpression, Expression, Function, ObjectPropertyKind,
    ReturnStatement, Statement, Super,
};
use oxc::ast_visit::Visit;
use oxc::syntax::scope::ScopeFlags;

#[derive(Default)]
struct Supers {
    is_found: bool,
}

impl Visit<'_> for Supers {
    fn visit_super(&mut self, _: &Super) {
        self.is_found = true;
    }
}

/// Whether an expression reaches for `super`, which only a method of the class itself may.
pub(super) fn expression_uses_super(expression: &Expression<'_>) -> bool {
    let mut supers = Supers::default();
    supers.visit_expression(expression);
    supers.is_found
}

/// Whether a statement reaches for `super`.
pub(super) fn statement_uses_super(statement: &Statement<'_>) -> bool {
    let mut supers = Supers::default();
    supers.visit_statement(statement);
    supers.is_found
}

/// Finds a `return`, without entering the functions within.
#[derive(Default)]
struct Returns {
    is_found: bool,
}

impl<'a> Visit<'a> for Returns {
    fn visit_return_statement(&mut self, _: &ReturnStatement<'a>) {
        self.is_found = true;
    }

    fn visit_function(&mut self, _: &Function<'a>, _: ScopeFlags) {}

    fn visit_arrow_function_expression(&mut self, _: &ArrowFunctionExpression<'a>) {}
}

/// Whether a statement of a constructor returns from it. The `return` of a function within it does
/// not.
pub(super) fn returns(statement: &Statement<'_>) -> bool {
    let mut found = Returns::default();
    found.visit_statement(statement);
    found.is_found
}

/// Whether making the value runs no code of the project's: a literal, a name, and what is made of
/// those. A function counts inside a list or an object, and not on its own: a living instance is
/// given the new one when its text changes, which the registry has to hear of.
pub(super) fn is_inert(expression: &Expression<'_>) -> bool {
    match expression {
        Expression::ArrayExpression(list) => list.elements.iter().all(is_inert_element),
        Expression::BinaryExpression(binary) => is_inert(&binary.left) && is_inert(&binary.right),
        Expression::ObjectExpression(object) => object.properties.iter().all(is_inert_property),
        Expression::TemplateLiteral(template) => template.expressions.iter().all(is_inert),
        Expression::UnaryExpression(unary) => is_inert(&unary.argument),
        Expression::Identifier(_) => true,
        _ => expression.is_literal(),
    }
}

/// Whether what an object or a list holds is only a value.
fn is_inert_part(expression: &Expression<'_>) -> bool {
    expression.is_function() || is_inert(expression)
}

fn is_inert_element(element: &ArrayExpressionElement<'_>) -> bool {
    let is_hole = matches!(element, ArrayExpressionElement::Elision(_));
    is_hole || element.as_expression().is_some_and(is_inert_part)
}

fn is_inert_property(property: &ObjectPropertyKind<'_>) -> bool {
    match property {
        ObjectPropertyKind::ObjectProperty(property) => {
            property.key.static_name().is_some() && is_inert_part(&property.value)
        }
        ObjectPropertyKind::MethodProperty(method) => method.key.static_name().is_some(),
        ObjectPropertyKind::SpreadProperty(_) => false,
    }
}
