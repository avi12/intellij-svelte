//! The names a top level statement refers to, told apart by whether they are reached while the
//! module loads or only from inside a function body.

use std::collections::BTreeSet;

use oxc::ast::ast::{
    ArrowFunctionExpression, CallExpression, Expression, Function, IdentifierReference,
};
use oxc::ast_visit::{walk, Visit};
use oxc::semantic::ScopeFlags;
use oxc::span::{GetSpan, Span};

use crate::code::slice::module::Depth;

/// Finds the names a statement refers to, apart from those only a function body reaches.
#[derive(Default)]
pub(super) struct References {
    pub(super) loaded: BTreeSet<(String, Depth)>,
    pub(super) all: BTreeSet<String>,
    pub(super) bodies: Vec<Span>,
    inside_body: usize,
}

impl References {
    fn note(&mut self, name: &str, depth: Depth) {
        self.all.insert(name.to_owned());
        let is_at_load = self.inside_body == 0;
        if is_at_load {
            self.loaded.insert((name.to_owned(), depth));
        }
    }

    fn enter_body(&mut self, body: Option<Span>) {
        let is_outermost_body = self.inside_body == 0;
        if is_outermost_body {
            self.bodies.extend(body);
        }
        self.inside_body += 1;
    }
}

impl<'a> Visit<'a> for References {
    fn visit_identifier_reference(&mut self, identifier: &IdentifierReference<'a>) {
        self.note(&identifier.name, Depth::Loaded);
    }

    fn visit_call_expression(&mut self, call: &CallExpression<'a>) {
        if let Expression::Identifier(callee) = &call.callee {
            self.note(&callee.name, Depth::Called);
        }
        walk::walk_call_expression(self, call);
    }

    fn visit_function(&mut self, function: &Function<'a>, flags: ScopeFlags) {
        self.enter_body(function.body.as_ref().map(|body| body.span));
        walk::walk_function(self, function, flags);
        self.inside_body -= 1;
    }

    fn visit_arrow_function_expression(&mut self, arrow: &ArrowFunctionExpression<'a>) {
        self.enter_body(Some(arrow.body.span()));
        walk::walk_arrow_function_expression(self, arrow);
        self.inside_body -= 1;
    }
}
