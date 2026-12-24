//! The semicolons a source leaves to the parser. The parser ends a statement at a line's end only
//! where the next line cannot go on with it, and an edit changes the next line: an imported call
//! starts with `(`, and an import that is gone leaves what came before it to what comes after it.
//! So each statement gets the semicolon the parser took it to have.

use oxc::ast::ast::{Declaration, Directive, ExportDefaultDeclarationKind, Program, Statement};
use oxc::ast_visit::{walk, Visit};
use oxc::span::{GetSpan, Span};

use crate::code::transform::Edit;

const TERMINATOR: char = ';';

struct Terminators<'s> {
    source: &'s str,
    edits: Vec<Edit>,
}

impl Terminators<'_> {
    fn terminate(&mut self, span: Span) {
        let is_terminated = usize::try_from(span.end)
            .ok()
            .and_then(|end| self.source.get(..end))
            .is_none_or(|text| text.ends_with(TERMINATOR));
        if !is_terminated {
            let end = Span::new(span.end, span.end);
            self.edits.push((end, TERMINATOR.to_string()));
        }
    }
}

/// Whether the grammar ends the statement with a semicolon, written or not.
fn takes_semicolon(statement: &Statement<'_>) -> bool {
    match statement {
        Statement::BreakStatement(_)
        | Statement::ContinueStatement(_)
        | Statement::DebuggerStatement(_)
        | Statement::DoWhileStatement(_)
        | Statement::ExpressionStatement(_)
        | Statement::ReturnStatement(_)
        | Statement::ThrowStatement(_)
        | Statement::VariableDeclaration(_) => true,
        Statement::ExportDeclaration(export) => {
            matches!(export.declaration, Declaration::VariableDeclaration(_))
        }
        Statement::ExportDefaultDeclaration(export) => is_expression(&export.declaration),
        _ => false,
    }
}

/// Whether a default export is an expression, not a function or a class it declares.
fn is_expression(exported: &ExportDefaultDeclarationKind<'_>) -> bool {
    exported.as_expression().is_some()
}

impl<'a> Visit<'a> for Terminators<'_> {
    fn visit_statement(&mut self, statement: &Statement<'a>) {
        walk::walk_statement(self, statement);
        if takes_semicolon(statement) {
            self.terminate(statement.span());
        }
    }

    fn visit_directive(&mut self, directive: &Directive<'a>) {
        self.terminate(directive.span);
    }
}

/// The edits that write each semicolon `source` leaves out.
pub(super) fn terminators(source: &str, program: &Program<'_>) -> Vec<Edit> {
    let mut found = Terminators {
        source,
        edits: Vec::new(),
    };
    found.visit_program(program);
    found.edits
}
