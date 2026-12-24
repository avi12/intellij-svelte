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
use crate::module_id::Query;

/// What the `type` attribute of an import asks for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Asked {
    Css,
    Json,
    Text,
}

impl Asked {
    const ALL: [(&str, Self); 3] = [
        ("css", Self::Css),
        ("json", Self::Json),
        ("text", Self::Text),
    ];

    fn named(name: &str) -> Option<Self> {
        let found = Self::ALL.into_iter().find(|(known, _)| *known == name);
        found.map(|(_, asked)| asked)
    }

    fn of_clause(clause: &WithClause<'_>) -> Option<Self> {
        let is_type = |key: Option<&str>| key == Some("type");
        let mut entries = clause.with_entries.iter();
        let kind = entries.find(|entry| is_type(entry.key.as_js_str().as_str()))?;
        kind.value.value.as_str().and_then(Self::named)
    }

    /// `specifier` asking for this kind of module, for a server that answers every kind as
    /// `JavaScript`: the import has no attribute left to say it.
    fn asked_of(self, specifier: &str) -> String {
        let kind = Self::ALL.into_iter().find(|(_, asked)| *asked == self);
        let kind = kind.map_or_default(|(name, _)| name);
        let separator = if specifier.contains('?') { '&' } else { '?' };
        format!("{specifier}{separator}type={kind}")
    }

    /// What the options of a dynamic import ask for: `{ with: { type: "json" } }`.
    fn of_options(options: &Expression<'_>) -> Option<Self> {
        let Expression::ObjectExpression(options) = options else {
            return None;
        };
        let Some(Expression::ObjectExpression(attributes)) = property(options, "with") else {
            return None;
        };
        let Some(Expression::StringLiteral(kind)) = property(attributes, "type") else {
            return None;
        };
        kind.value.as_str().and_then(Self::named)
    }
}

/// Passes every static specifier, every literal dynamic one and every dependency of
/// `import.meta.hot.accept` through a [`Rewrite`], noting each literal that was replaced.
pub(super) struct Rewriter<'a, 'r, 'f> {
    pub(super) allocator: &'a Allocator,
    pub(super) rewrite: &'r mut Rewrite<'f>,
    pub(super) edits: Vec<Edit>,
    /// Whether `with { type: "json" }` and `"css"` are taken out and asked for in the specifier
    /// instead, for a server that answers both as `JavaScript`.
    pub(super) is_dropping_json_type: bool,
    pub(super) failure: Option<Error>,
}

impl<'a> Rewriter<'a, '_, '_> {
    /// `asked` is what the import's `type` says: the text of a file is a module of its own, which
    /// the file's `?text` names.
    fn replace(&mut self, literal: &mut StringLiteral<'a>, asked: Option<Asked>) {
        if self.failure.is_some() {
            return;
        }
        // A specifier that is not valid Unicode names no file
        let Some(specifier) = literal.value.as_str() else {
            return;
        };
        let wanted = match asked {
            Some(Asked::Text) => Query::Text.asked_of(specifier),
            Some(kind) if self.is_answered(asked) => kind.asked_of(specifier),
            Some(Asked::Json | Asked::Css) | None => specifier.to_owned(),
        };
        match (self.rewrite)(&wanted) {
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
    /// Whether the attribute goes with the literal: text is always a module of `JavaScript` here,
    /// JSON and stylesheets are where the server answers them as one.
    fn is_answered(&self, asked: Option<Asked>) -> bool {
        match asked {
            Some(Asked::Text) => true,
            Some(Asked::Json | Asked::Css) => self.is_dropping_json_type,
            None => false,
        }
    }

    fn import(
        &mut self,
        source: &mut StringLiteral<'a>,
        clause: &mut Option<oxc::allocator::Box<'a, WithClause<'a>>>,
    ) {
        let asked = clause.as_deref().and_then(Asked::of_clause);
        self.replace(source, asked);
        if !self.is_answered(asked) {
            return;
        }
        if let Some(clause) = clause.take() {
            // The clause's span starts at its brace: the cut starts at the specifier, for `with`
            let span = Span::new(source.span.end, clause.span.end);
            self.edits.push((span, String::new()));
        }
    }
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
        self.import(&mut declaration.source, &mut declaration.with_clause);
    }

    fn visit_export_all_declaration(&mut self, declaration: &mut ExportAllDeclaration<'a>) {
        self.import(&mut declaration.source, &mut declaration.with_clause);
    }

    fn visit_export_from_declaration(&mut self, declaration: &mut ExportFromDeclaration<'a>) {
        self.import(&mut declaration.source, &mut declaration.with_clause);
    }

    fn visit_call_expression(&mut self, call: &mut CallExpression<'a>) {
        if is_hot_accept(&call.callee) {
            match call.arguments.first_mut() {
                Some(Argument::StringLiteral(dependency)) => self.replace(dependency, None),
                Some(Argument::ArrayExpression(list)) => {
                    for element in &mut list.elements {
                        if let ArrayExpressionElement::StringLiteral(dependency) = element {
                            self.replace(dependency, None);
                        }
                    }
                }
                _ => {}
            }
        }
        walk_mut::walk_call_expression(self, call);
    }

    fn visit_import_expression(&mut self, expression: &mut ImportExpression<'a>) {
        let asked = expression.options.as_ref().and_then(Asked::of_options);
        // The type of a computed specifier stays: by it the browser says what it wants
        let mut is_answered = false;
        if let Expression::StringLiteral(source) = &mut expression.source {
            self.replace(source, asked);
            is_answered = self.is_answered(asked);
        }
        let source_end = expression.source.span().end;
        if let Some(options) = expression.options.take_if(|_| is_answered) {
            // The comma between the two arguments goes with the second
            let span = Span::new(source_end, options.span().end);
            self.edits.push((span, String::new()));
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

#[cfg(test)]
mod tests {
    use crate::code::transform::{transform, Language};
    use crate::config::Defines;
    use crate::module_id::ModuleId;

    /// The code with each specifier in brackets, and what was asked for.
    fn rewritten(code: &str, language: Language) -> (String, Vec<String>) {
        let id: ModuleId = serde_json::from_str("\"C:/project/main.js\"").unwrap();
        let mut asked = Vec::new();
        let mut rewrite = |specifier: &str| {
            asked.push(specifier.to_owned());
            Ok(format!("[{specifier}]"))
        };
        let defines = Defines::default();
        let code = transform(&id, code, language, &defines, Some(&mut rewrite)).unwrap();
        (code, asked)
    }

    const TYPED: &str = "import sheet from \"./a.css\" with { type: \"css\" };\n\
                         export { default } from \"./b.json\" with { type: \"json\" };\n\
                         import(\"./c.css\", { with: { type: \"css\" } });\n";

    #[test]
    fn a_server_that_answers_by_url_is_asked_for_the_type() {
        let (code, asked) = rewritten(TYPED, Language::JavaScriptByUrl);
        let expected = ["./a.css?type=css", "./b.json?type=json", "./c.css?type=css"];
        assert_eq!(asked, expected);
        assert!(!code.contains("with"), "{code}");
    }

    #[test]
    fn a_runtime_that_reads_the_type_itself_keeps_it() {
        let (code, asked) = rewritten(TYPED, Language::JavaScript);
        assert_eq!(asked, ["./a.css", "./b.json", "./c.css"]);
        assert_eq!(code.matches("type").count(), 3, "{code}");
    }

    /// Only the browser knows the file, so only it can say by the attribute what it wants of it.
    #[test]
    fn a_computed_import_keeps_its_type() {
        let source = "import(`./${name}.json`, { with: { type: \"json\" } });";
        let (code, asked) = rewritten(source, Language::JavaScriptByUrl);
        assert_eq!((code.as_str(), asked.len()), (source, 0));
    }
}
