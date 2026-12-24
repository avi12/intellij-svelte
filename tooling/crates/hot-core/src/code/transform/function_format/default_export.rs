//! `export default`: a function that has no name still hoists, and what the statement gives a name
//! to is called `default`, as in a module.

use std::fmt::Write as _;

use oxc::ast::ast::{ExportDefaultDeclaration, ExportDefaultDeclarationKind};
use oxc::span::{GetSpan, Span};

use crate::code::naming::{name_around, naming};
use crate::code::transform::function_format::{lines_of, Converter};

const VALUE: &str = "__vite_ssr_default__";
/// What the statement calls what has no name.
const NAME: &str = "default";

impl<'a> Converter<'_, 'a> {
    fn insert(&mut self, offset: u32, text: &str) {
        let place = Span::new(offset, offset);
        self.edits.push((place, text.to_owned()));
    }

    pub(super) fn export_default(&mut self, export: &ExportDefaultDeclaration<'a>) {
        let exported = &export.declaration;
        let prefix = Span::new(export.span.start, exported.span().start);
        let id = match exported {
            ExportDefaultDeclarationKind::FunctionDeclaration(function) => &function.id,
            ExportDefaultDeclarationKind::ClassDeclaration(class) => &class.id,
            _ => &None,
        };
        if let Some(id) = id {
            // A named function or class is a declaration, and a declaration hoists
            self.blank(prefix);
            self.export(NAME, &id.name);
            return;
        }
        self.export(NAME, VALUE);
        if let ExportDefaultDeclarationKind::FunctionDeclaration(function) = exported {
            self.blank(prefix);
            self.insert(function.params.span.start, &format!(" {VALUE}"));
            // Writing to a `String` cannot fail
            let _ = write!(
                self.exports,
                "Object.defineProperty({VALUE},\"name\",{{value:\"{NAME}\",configurable:true}});"
            );
            return;
        }
        let is_class = matches!(exported, ExportDefaultDeclarationKind::ClassDeclaration(_));
        let (before, after) = exported
            .as_expression()
            .map_or_else(|| naming(NAME), |expression| name_around(expression, NAME));
        let lines = lines_of(self.source, prefix);
        self.edits
            .push((prefix, format!("const {VALUE} = {lines}{before}")));
        // The statement's own semicolon follows an expression; a declaration has none
        let end = if is_class { ";" } else { "" };
        self.insert(exported.span().end, &format!("{after}{end}"));
    }
}
