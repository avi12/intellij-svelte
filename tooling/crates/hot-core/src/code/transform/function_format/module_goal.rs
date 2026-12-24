//! What only a module's own code may say, or reads another way than a function's: `import.meta`,
//! `import(...)`, `arguments` outside every function, and `<!--`, which starts a comment in every
//! code but a module's.

use oxc::ast::ast::{Expression, ImportExpression, ImportMeta, Program, UnaryExpression};
use oxc::ast::AstKind;
use oxc::ast_visit::{walk, Visit};
use oxc::semantic::{NodeId, Semantic};
use oxc::span::{GetSpan, Span};
use oxc::syntax::operator::{UnaryOperator, UpdateOperator};

use crate::code::transform::function_format::{lines_of, read_as};
use crate::code::transform::Edit;

const IMPORT_META: &str = "__vite_ssr_import_meta__";
const DYNAMIC_IMPORT: &str = "__vite_ssr_dynamic_import__";
const ARGUMENTS: &str = "arguments";
/// A name nothing declares: a module has no `arguments`, so reading it throws and `typeof` says so.
const NO_ARGUMENTS: &str = "__vite_ssr_arguments__";

struct Specials<'s> {
    source: &'s str,
    edits: Vec<Edit>,
}

impl<'a> Visit<'a> for Specials<'_> {
    fn visit_import_meta(&mut self, meta: &ImportMeta) {
        self.edits.push((meta.span, IMPORT_META.to_owned()));
    }

    fn visit_import_expression(&mut self, import: &ImportExpression<'a>) {
        let specifier = import.source.span();
        let head = Span::new(import.span.start, specifier.start);
        self.edits.push((head, format!("{DYNAMIC_IMPORT}(")));
        let lines = lines_of(self.source, head);
        if !lines.is_empty() {
            // The evaluator finds a specifier straight after the parenthesis, so its lines follow it
            let end = Span::new(specifier.end, specifier.end);
            self.edits.push((end, lines));
        }
        walk::walk_import_expression(self, import);
    }

    fn visit_unary_expression(&mut self, unary: &UnaryExpression<'a>) {
        let is_decremented = matches!(&unary.argument, Expression::UpdateExpression(update)
            if update.prefix && update.operator == UpdateOperator::Decrement);
        let is_negated_decrement = unary.operator == UnaryOperator::LogicalNot && is_decremented;
        if is_negated_decrement {
            // `a<!--b` is `a < !--b`
            let start = Span::new(unary.span.start, unary.span.start);
            self.edits.push((start, " ".to_owned()));
        }
        walk::walk_unary_expression(self, unary);
    }
}

/// Whether `arguments` at `node` is that of no function; an arrow function has none of its own.
fn is_outside_functions(semantic: &Semantic<'_>, node: NodeId) -> bool {
    let mut ancestors = semantic.nodes().ancestor_kinds(node);
    !ancestors.any(|kind| matches!(kind, AstKind::Function(_)))
}

fn stray_arguments(semantic: &Semantic<'_>) -> Vec<Edit> {
    let scoping = semantic.scoping();
    let unresolved = scoping.root_unresolved_references().get(ARGUMENTS);
    unresolved
        .into_iter()
        .flatten()
        .map(|id| scoping.get_reference(*id).node_id())
        .filter(|node| is_outside_functions(semantic, *node))
        .filter_map(|node| read_as(semantic, node, ARGUMENTS, NO_ARGUMENTS))
        .collect()
}

/// The edits that make a module's own forms ones a function's body takes.
pub(super) fn edits(source: &str, semantic: &Semantic<'_>, program: &Program<'_>) -> Vec<Edit> {
    let mut specials = Specials {
        source,
        edits: Vec::new(),
    };
    specials.visit_program(program);
    specials.edits.extend(stray_arguments(semantic));
    specials.edits
}
