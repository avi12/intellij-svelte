//! What a module says between its imports and its own code, so that modules imported side by side
//! wait for their top-level `await` at the same time.

use oxc::ast::ast::{
    ArrowFunctionExpression, AwaitExpression, ForOfStatement, Function, Program,
    VariableDeclaration, VariableDeclarationKind,
};
use oxc::ast_visit::{walk, Visit};
use oxc::syntax::scope::ScopeFlags;

/// The helper the evaluator passes.
const READY: &str = "__vite_ssr_ready__";

/// Finds an `await` that no function holds.
#[derive(Default)]
struct Awaits {
    is_found: bool,
}

impl<'a> Visit<'a> for Awaits {
    fn visit_await_expression(&mut self, _: &AwaitExpression<'a>) {
        self.is_found = true;
    }

    fn visit_for_of_statement(&mut self, statement: &ForOfStatement<'a>) {
        self.is_found |= statement.r#await;
        walk::walk_for_of_statement(self, statement);
    }

    fn visit_variable_declaration(&mut self, declaration: &VariableDeclaration<'a>) {
        self.is_found |= declaration.kind == VariableDeclarationKind::AwaitUsing;
        walk::walk_variable_declaration(self, declaration);
    }

    fn visit_function(&mut self, _: &Function<'a>, _: ScopeFlags) {}

    fn visit_arrow_function_expression(&mut self, _: &ArrowFunctionExpression<'a>) {}
}

/// The call of the helper, for a module that has imports or waits.
pub(super) fn ready(program: &Program<'_>, is_importing: bool) -> String {
    let mut awaits = Awaits::default();
    awaits.visit_program(program);
    let is_awaiting = awaits.is_found;
    let is_plain = !is_importing && !is_awaiting;
    if is_plain {
        return String::new();
    }
    format!(
        "if(typeof {READY}===\"function\"){{const waiting={READY}({is_awaiting});if(waiting)await waiting;}}"
    )
}
