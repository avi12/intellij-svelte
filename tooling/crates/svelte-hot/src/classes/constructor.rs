//! Each constructor statement runs under a mark, and the class says when an instance is made.

use std::collections::HashSet;

use oxc::ast::ast::{
    AssignmentTarget, Class, ClassElement, Expression, FormalParameters, Function, FunctionBody,
    MethodDefinitionKind, Statement,
};
use oxc::span::{GetSpan, Span};
use oxc::syntax::operator::AssignmentOperator;

use crate::classes::literal::literal;
use crate::classes::rewrite::Rewrite;
use crate::classes::scope::{declared_by, mentions, vars_of};
use crate::classes::search::{returns, statement_uses_super};
use crate::classes::HELPER;

/// A statement of a constructor's body. A directive (`"use strict"`) is one too, with no
/// [`Statement`] of its own.
#[derive(Clone, Copy)]
struct Line<'b, 'a> {
    span: Span,
    statement: Option<&'b Statement<'a>>,
}

impl Line<'_, '_> {
    fn is_super_call(self) -> bool {
        let Some(Statement::ExpressionStatement(statement)) = self.statement else {
            return false;
        };
        let Expression::CallExpression(call) = &statement.expression else {
            return false;
        };
        matches!(call.callee, Expression::Super(_))
    }

    /// Whether it only works inside the constructor, so nothing can run again.
    fn is_bound_to_constructor(self) -> bool {
        self.statement
            .is_some_and(|statement| returns(statement) || statement_uses_super(statement))
    }
}

fn lines_of<'b, 'a>(body: &'b FunctionBody<'a>) -> Vec<Line<'b, 'a>> {
    let directives = body.directives.iter().map(|directive| Line {
        span: directive.span,
        statement: None,
    });
    let statements = body.statements.iter().map(|statement| Line {
        span: statement.span(),
        statement: Some(statement),
    });
    directives.chain(statements).collect()
}

/// The property a statement does nothing but set: `this.name = value`.
fn assigned_name(rewrite: &Rewrite<'_, '_, '_>, line: Line<'_, '_>) -> Option<String> {
    let Some(Statement::ExpressionStatement(statement)) = line.statement else {
        return None;
    };
    let Expression::AssignmentExpression(assignment) = &statement.expression else {
        return None;
    };
    let is_plain = assignment.operator == AssignmentOperator::Assign;
    if !is_plain {
        return None;
    }
    match &assignment.left {
        AssignmentTarget::PrivateFieldExpression(member) => {
            let is_own = matches!(member.object, Expression::ThisExpression(_));
            let name = rewrite.privates.unit_name(member.field.name.as_str())?;
            is_own.then_some(name)
        }
        AssignmentTarget::StaticMemberExpression(member) => {
            let is_own = matches!(member.object, Expression::ThisExpression(_));
            is_own.then(|| member.property.name.as_str().to_owned())
        }
        _ => None,
    }
}

fn declared_in<'a>(lines: &[Line<'_, 'a>]) -> HashSet<&'a str> {
    let statements = lines.iter().filter_map(|line| line.statement);
    statements.flat_map(declared_by).collect()
}

fn any_mentions(lines: &[Line<'_, '_>], names: &HashSet<&str>) -> bool {
    let mut statements = lines.iter().filter_map(|line| line.statement);
    statements.any(|statement| mentions(statement, names))
}

/// Whether moving `rest` into functions of their own would cut a name off from what mentions it:
/// `head` (up to `super(...)`) stays in the constructor, and a `var` that repeats a parameter would
/// become a second variable.
fn is_split_by_scope(
    parameters: &FormalParameters<'_>,
    head: &[Line<'_, '_>],
    rest: &[Line<'_, '_>],
) -> bool {
    let is_shared =
        any_mentions(head, &declared_in(rest)) || any_mentions(rest, &declared_in(head));
    if is_shared {
        return true;
    }
    let rest_rest = parameters.rest.iter().map(|rest| &rest.rest.argument);
    let patterns = parameters.items.iter().map(|item| &item.pattern);
    let taken: HashSet<&str> = patterns
        .chain(rest_rest)
        .flat_map(|pattern| pattern.get_binding_identifiers())
        .map(|id| id.name.as_str())
        .collect();
    rest.iter()
        .filter_map(|line| line.statement)
        .flat_map(vars_of)
        .any(|name| taken.contains(name))
}

/// The statements after `super(...)`, in the runs that can run again on their own.
fn runs_of<'l, 'b, 'a>(lines: &'l [Line<'b, 'a>]) -> Vec<&'l [Line<'b, 'a>]> {
    let declared = declared_in(lines);
    // What declares a name stays with everything that mentions it: a closure written before the
    // declaration, or a call of a hoisted function, as much as what comes after
    let first = lines.iter().position(|line| {
        line.statement.is_some_and(|statement| {
            !declared_by(statement).is_empty() || mentions(statement, &declared)
        })
    });
    let (alone, together) = lines.split_at(first.unwrap_or(lines.len()));
    let mut runs: Vec<_> = alone.chunks(1).collect();
    if !together.is_empty() {
        runs.push(together);
    }
    runs
}

/// The text from the first parameter to the last.
fn parameters_span(parameters: &FormalParameters<'_>) -> Option<Span> {
    let rest = parameters.rest.as_ref().map(|rest| rest.span);
    let first = parameters.items.first().map(|item| item.span).or(rest)?;
    let last = rest.or_else(|| parameters.items.last().map(|item| item.span))?;
    Some(Span::new(first.start, last.end))
}

fn constructor_of<'b, 'a>(class: &'b Class<'a>) -> Option<&'b Function<'a>> {
    class.body.body.iter().find_map(|member| {
        let ClassElement::MethodDefinition(method) = member else {
            return None;
        };
        let is_constructor = method.kind == MethodDefinitionKind::Constructor;
        is_constructor.then(|| &*method.value)
    })
}

/// Marks the constructor's statements, giving the class a constructor when it has none.
pub(super) fn wrap_constructor(
    rewrite: &mut Rewrite<'_, '_, '_>,
    class: &Class<'_>,
) -> serde_json::Result<()> {
    let made = format!(
        ";{HELPER}.made(this, {}, arguments);",
        literal(&rewrite.key)?
    );
    let Some(constructor) = constructor_of(class) else {
        let parent = if class.heritage.is_some() {
            "super(...arguments);"
        } else {
            ""
        };
        let closing_brace = class.body.span.end.saturating_sub(1);
        let added = format!(";constructor() {{ {parent}{made} }}");
        rewrite.edits.append_left(closing_brace, &added);
        return Ok(());
    };
    let Some(body) = &constructor.body else {
        return Ok(());
    };
    rewrite.parameters = parameters_span(&constructor.params)
        .map_or_else(String::new, |span| rewrite.edits.slice(span));
    let lines = lines_of(body);
    let super_call = lines.iter().position(|line| line.is_super_call());
    let after_super = super_call.map_or(0, |found| found + 1);
    let (head, rest) = lines.split_at_checked(after_super).unwrap_or_default();
    let is_marked = !rest.iter().any(|line| line.is_bound_to_constructor())
        && !is_split_by_scope(&constructor.params, head, rest);
    let runs = if is_marked { runs_of(rest) } else { Vec::new() };
    let mut marks = Vec::new();
    for run in runs {
        let (Some(head), Some(tail)) = (run.first(), run.last()) else {
            continue;
        };
        let span = Span::new(head.span.start, tail.span.end);
        let is_alone = run.len() == 1;
        let name = is_alone.then(|| assigned_name(rewrite, *head)).flatten();
        let text = rewrite.edits.original(span);
        let current = rewrite.edits.slice(span);
        let mark = rewrite.add_unit(text, name, &current)?;
        marks.push((span, format!(";{HELPER}.run(this, {mark}, () => {{")));
    }
    let made_at = rest
        .first()
        .map_or_else(|| body.span.end.saturating_sub(1), |line| line.span.start);
    rewrite.edits.prepend_right(made_at, &made);
    for (span, open) in marks {
        rewrite.edits.prepend_right(span.start, &open);
        rewrite.edits.append_left(span.end, "});");
    }
    Ok(())
}
