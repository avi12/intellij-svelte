//! What the rewrite asks of a part of a class: whether it reaches for `super`, or returns.

use oxc::ast::ast::{
    ArrowFunctionExpression, Expression, Function, ReturnStatement, Statement, Super,
};
use oxc::ast_visit::{walk, Visit};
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

/// Whether a statement of a constructor returns from it. A function it declares is searched too:
/// its `return` leaves the statements unmarked, which is only the careful choice.
pub(super) fn returns(statement: &Statement<'_>) -> bool {
    let mut found = Returns::default();
    match statement {
        Statement::FunctionDeclaration(function) => {
            walk::walk_function(&mut found, function, ScopeFlags::Function);
        }
        other => found.visit_statement(other),
    }
    found.is_found
}
