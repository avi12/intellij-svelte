//! The rewriting of import specifiers.

use oxc::allocator::Allocator;
use oxc::ast::ast::{
    Argument, ArrayExpressionElement, CallExpression, ExportAllDeclaration, ExportFromDeclaration,
    Expression, ImportDeclaration, ImportExpression, StringLiteral,
};
use oxc::ast_visit::{walk_mut, VisitMut};

use crate::code::transform::{Edit, Rewrite};
use crate::error::Error;

/// Passes every static specifier, every literal dynamic one and every dependency of
/// `import.meta.hot.accept` through a [`Rewrite`], noting each literal that was replaced.
pub(super) struct Rewriter<'a, 'r, 'f> {
    pub(super) allocator: &'a Allocator,
    pub(super) rewrite: &'r mut Rewrite<'f>,
    pub(super) edits: Vec<Edit>,
    pub(super) failure: Option<Error>,
}

impl<'a> Rewriter<'a, '_, '_> {
    fn replace(&mut self, literal: &mut StringLiteral<'a>) {
        if self.failure.is_some() {
            return;
        }
        // A specifier that is not valid Unicode names no file
        let Some(specifier) = literal.value.as_str() else {
            return;
        };
        match (self.rewrite)(specifier) {
            Ok(replacement) => {
                match serde_json::to_string(&replacement) {
                    Ok(quoted) => self.edits.push((literal.span, quoted)),
                    Err(error) => self.failure = Some(error.into()),
                }
                literal.value = self.allocator.alloc_str(&replacement).into();
                literal.raw = None;
            }
            Err(error) => self.failure = Some(error),
        }
    }
}

impl<'a> VisitMut<'a> for Rewriter<'a, '_, '_> {
    fn visit_import_declaration(&mut self, declaration: &mut ImportDeclaration<'a>) {
        self.replace(&mut declaration.source);
    }

    fn visit_export_all_declaration(&mut self, declaration: &mut ExportAllDeclaration<'a>) {
        self.replace(&mut declaration.source);
    }

    fn visit_export_from_declaration(&mut self, declaration: &mut ExportFromDeclaration<'a>) {
        self.replace(&mut declaration.source);
    }

    fn visit_call_expression(&mut self, call: &mut CallExpression<'a>) {
        if is_hot_accept(&call.callee) {
            match call.arguments.first_mut() {
                Some(Argument::StringLiteral(dependency)) => self.replace(dependency),
                Some(Argument::ArrayExpression(list)) => {
                    for element in &mut list.elements {
                        if let ArrayExpressionElement::StringLiteral(dependency) = element {
                            self.replace(dependency);
                        }
                    }
                }
                _ => {}
            }
        }
        walk_mut::walk_call_expression(self, call);
    }

    fn visit_import_expression(&mut self, expression: &mut ImportExpression<'a>) {
        if let Expression::StringLiteral(source) = &mut expression.source {
            self.replace(source);
        }
        walk_mut::walk_import_expression(self, expression);
    }
}

/// Whether the callee is `import.meta.hot.accept`, with or without `?.`.
fn is_hot_accept(callee: &Expression<'_>) -> bool {
    let Expression::StaticMemberExpression(accept) = callee else {
        return false;
    };
    let Expression::StaticMemberExpression(hot) = &accept.object else {
        return false;
    };
    accept.property.name == "accept"
        && hot.property.name == "hot"
        && matches!(hot.object, Expression::ImportMeta(_))
}
