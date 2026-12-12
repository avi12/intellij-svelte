//! Which names a constructor's statements declare in its own scope, and which they mention. A
//! statement moved into a function of its own takes what it declares with it, so whatever mentions
//! one of those names has to move with it.

use std::collections::HashSet;

use oxc::ast::ast::{
    ArrowFunctionExpression, Class, Function, IdentifierReference, Statement, VariableDeclaration,
};
use oxc::ast_visit::{walk, Visit};
use oxc::syntax::scope::ScopeFlags;

/// A direct `eval` may mention any name.
const EVAL: &str = "eval";

/// Collects every `var`, which belongs to the whole function however deep it is written.
#[derive(Default)]
struct Vars<'a> {
    names: Vec<&'a str>,
}

impl<'a> Visit<'a> for Vars<'a> {
    fn visit_variable_declaration(&mut self, declaration: &VariableDeclaration<'a>) {
        if declaration.kind.is_var() {
            let ids = declaration
                .declarations
                .iter()
                .flat_map(|each| each.id.get_binding_identifiers());
            self.names.extend(ids.map(|id| id.name.as_str()));
        }
        walk::walk_variable_declaration(self, declaration);
    }

    fn visit_function(&mut self, _: &Function<'a>, _: ScopeFlags) {}

    fn visit_arrow_function_expression(&mut self, _: &ArrowFunctionExpression<'a>) {}

    fn visit_class(&mut self, _: &Class<'a>) {}
}

/// The `var` names a statement of a constructor declares.
pub(super) fn vars_of<'a>(statement: &Statement<'a>) -> Vec<&'a str> {
    let mut vars = Vars::default();
    vars.visit_statement(statement);
    vars.names
}

/// Every name a statement of a constructor declares for the statements around it.
pub(super) fn declared_by<'a>(statement: &Statement<'a>) -> Vec<&'a str> {
    match statement {
        Statement::VariableDeclaration(declaration) => declaration
            .declarations
            .iter()
            .flat_map(|each| each.id.get_binding_identifiers())
            .map(|id| id.name.as_str())
            .collect(),
        Statement::FunctionDeclaration(function) => {
            function.id.iter().map(|id| id.name.as_str()).collect()
        }
        Statement::ClassDeclaration(class) => class.id.iter().map(|id| id.name.as_str()).collect(),
        other => vars_of(other),
    }
}

struct Mentions<'n, 'a> {
    names: &'n HashSet<&'a str>,
    is_found: bool,
}

impl<'a> Visit<'a> for Mentions<'_, '_> {
    fn visit_identifier_reference(&mut self, reference: &IdentifierReference<'a>) {
        let name = reference.name.as_str();
        self.is_found |= name == EVAL || self.names.contains(name);
    }
}

/// Whether a statement reads or writes one of `names`, closures within it included. A name an inner
/// scope declares again counts too, which is only the careful choice.
pub(super) fn mentions(statement: &Statement<'_>, names: &HashSet<&str>) -> bool {
    if names.is_empty() {
        return false;
    }
    let mut found = Mentions {
        names,
        is_found: false,
    };
    found.visit_statement(statement);
    found.is_found
}
