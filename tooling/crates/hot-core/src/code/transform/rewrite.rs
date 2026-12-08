//! The rewriting of import specifiers.

use oxc::allocator::Allocator;
use oxc::ast::ast::{
    Argument, ArrayExpressionElement, CallExpression, ExportAllDeclaration, ExportFromDeclaration,
    Expression, ImportDeclaration, ImportExpression, ObjectExpression, ObjectPropertyKind,
    PropertyKey, StringLiteral, WithClause,
};
use oxc::ast_visit::{walk_mut, VisitMut};
use oxc::span::{GetSpan, Span};

use crate::code::transform::{Edit, Rewrite};
use crate::error::Error;

/// Passes every static specifier, every literal dynamic one and every dependency of
/// `import.meta.hot.accept` through a [`Rewrite`], noting each literal that was replaced.
pub(super) struct Rewriter<'a, 'r, 'f> {
    pub(super) allocator: &'a Allocator,
    pub(super) rewrite: &'r mut Rewrite<'f>,
    pub(super) edits: Vec<Edit>,
    /// Whether `with { type: "json" }` is taken out, for a server that answers JSON as `JavaScript`.
    pub(super) is_dropping_json_type: bool,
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

impl<'a> Rewriter<'a, '_, '_> {
    fn drop_json_clause(
        &mut self,
        source_end: u32,
        clause: &mut Option<oxc::allocator::Box<'a, WithClause<'a>>>,
    ) {
        let is_json = self.is_dropping_json_type
            && clause.as_ref().is_some_and(|clause| {
                clause.with_entries.iter().any(|entry| {
                    entry.key.as_js_str().as_str() == Some("type") && entry.value.value == "json"
                })
            });
        if !is_json {
            return;
        }
        if let Some(clause) = clause.take() {
            // The clause's span starts at its brace: the cut starts at the specifier, for `with`
            let span = Span::new(source_end, clause.span.end);
            self.edits.push((span, String::new()));
        }
    }

    fn drop_json_options(&mut self, expression: &mut ImportExpression<'a>) {
        let is_json =
            self.is_dropping_json_type && expression.options.as_ref().is_some_and(is_json_options);
        if !is_json {
            return;
        }
        let source_end = expression.source.span().end;
        if let Some(options) = expression.options.take() {
            // The comma between the two arguments goes with the second
            let span = Span::new(source_end, options.span().end);
            self.edits.push((span, String::new()));
        }
    }
}

/// Whether the options of a dynamic import are `{ with: { type: "json" } }`.
fn is_json_options(options: &Expression<'_>) -> bool {
    let Expression::ObjectExpression(options) = options else {
        return false;
    };
    let Some(Expression::ObjectExpression(attributes)) = property(options, "with") else {
        return false;
    };
    matches!(property(attributes, "type"), Some(Expression::StringLiteral(kind)) if kind.value == "json")
}

fn property<'o, 'a>(object: &'o ObjectExpression<'a>, name: &str) -> Option<&'o Expression<'a>> {
    object.properties.iter().find_map(|entry| {
        let ObjectPropertyKind::ObjectProperty(property) = entry else {
            return None;
        };
        let is_named = match &property.key {
            PropertyKey::StaticIdentifier(key) => key.name == name,
            PropertyKey::StringLiteral(key) => key.value == name,
            _ => false,
        };
        is_named.then_some(&property.value)
    })
}

impl<'a> VisitMut<'a> for Rewriter<'a, '_, '_> {
    fn visit_import_declaration(&mut self, declaration: &mut ImportDeclaration<'a>) {
        self.replace(&mut declaration.source);
        self.drop_json_clause(declaration.source.span.end, &mut declaration.with_clause);
    }

    fn visit_export_all_declaration(&mut self, declaration: &mut ExportAllDeclaration<'a>) {
        self.replace(&mut declaration.source);
        self.drop_json_clause(declaration.source.span.end, &mut declaration.with_clause);
    }

    fn visit_export_from_declaration(&mut self, declaration: &mut ExportFromDeclaration<'a>) {
        self.replace(&mut declaration.source);
        self.drop_json_clause(declaration.source.span.end, &mut declaration.with_clause);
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
        self.drop_json_options(expression);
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
