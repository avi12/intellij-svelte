//! The function format: a module's JavaScript as the body of an async function, the shape Vite's
//! module runner evaluates, so a module that was replaced can be freed. Node never unloads a
//! module it imported by URL; a function it called can be.
//!
//! The contract with the evaluator, whose helpers are the parameters of that function:
//!
//! - `__vite_ssr_import__(specifier, meta)` resolves to the module's exports. `meta` is left out
//!   for `import "x"` and `import * as ns`; else it holds `importedNames` (`"default"` for a
//!   default import) and, when the import has attributes, `attributes`.
//! - `__vite_ssr_dynamic_import__(specifier, options)` stands for `import(specifier, options)`: the
//!   options are the author's own, and their `with` is for the evaluator to pass on.
//! - `__vite_ssr_exportName__(name, () => value)` defines a live export; `__vite_ssr_exportAll__(exports)`
//!   copies the exports of `export * from`, but `default`.
//! - `__vite_ssr_import_meta__` stands for `import.meta`, its `resolve` included.
//! - `__vite_ssr_exports__` is the module's exports object; the helpers above write to it.
//! - `__vite_ssr_forward__(name, function)` answers what calls the newest version of a top-level
//!   function (`forward.rs`).
//!
//! What it never does: resolve a specifier (they stay as the server wrote them), add a line, or
//! change what a binding means. Every use of an imported name reads the import's namespace, so it
//! follows a module that exports it later (a cycle) or again (a live binding); a name that a
//! nearer scope declares again is no use of the import. The exports are defined first, then the
//! imports run in order, then the module's own code, so a module in a cycle finds the exports of
//! one that has not finished. Evaluate the body as strict code.

mod classes;
mod forward;

use std::collections::HashMap;
use std::fmt::Write;

use oxc::allocator::Allocator;
use oxc::ast::ast::{
    Declaration, ExportDeclaration, ExportDefaultDeclarationKind, ExportFromDeclaration,
    ExportNamedDeclaration, ImportDeclaration, ImportDeclarationSpecifier, ImportExpression,
    ImportMeta, ModuleExportName, Statement, WithClause,
};
use oxc::ast::AstKind;
use oxc::ast_visit::{walk, Visit};
use oxc::parser::Parser;
use oxc::semantic::{Semantic, SemanticBuilder, SymbolId};
use oxc::span::{GetSpan, SourceType, Span};

use crate::code::transform::{splice, Edit};
use crate::error::{Error, Result};
use crate::module_id::ModuleId;

const IMPORT: &str = "__vite_ssr_import__";
const DYNAMIC_IMPORT: &str = "__vite_ssr_dynamic_import__";
const EXPORT_NAME: &str = "__vite_ssr_exportName__";
const EXPORT_ALL: &str = "__vite_ssr_exportAll__";
const IMPORT_META: &str = "__vite_ssr_import_meta__";
const DEFAULT_VALUE: &str = "__vite_ssr_default__";

fn is_identifier(name: &str) -> bool {
    let mut characters = name.chars();
    let is_start = |character: char| character.is_alphabetic() || matches!(character, '_' | '$');
    let does_start = characters.next().is_some_and(is_start);
    does_start && characters.all(|character| is_start(character) || character.is_ascii_digit())
}

fn quoted(text: &str) -> String {
    serde_json::Value::from(text).to_string()
}

/// How the exports of module `variable` are read: `variable.name`, or `variable["a-b"]`.
fn member(variable: &str, name: &str) -> String {
    if is_identifier(name) {
        format!("{variable}.{name}")
    } else {
        format!("{variable}[{}]", quoted(name))
    }
}

fn export_name(name: &ModuleExportName<'_>) -> String {
    name.name().to_string()
}

/// The arguments of `__vite_ssr_import__` after the specifier.
fn meta_of(imported: &[String], clause: Option<&WithClause<'_>>) -> String {
    let mut meta = serde_json::Map::new();
    if !imported.is_empty() {
        meta.insert("importedNames".to_owned(), imported.into());
    }
    let attributes: serde_json::Map<String, serde_json::Value> = clause
        .into_iter()
        .flat_map(|clause| clause.with_entries.iter())
        .filter_map(|entry| {
            let key = entry.key.as_js_str().as_str()?;
            let value = entry.value.value.as_str()?;
            Some((key.to_owned(), value.into()))
        })
        .collect();
    if !attributes.is_empty() {
        meta.insert("attributes".to_owned(), attributes.into());
    }
    if meta.is_empty() {
        return String::new();
    }
    format!(", {}", serde_json::Value::Object(meta))
}

/// The lines a replaced statement took, kept so that nothing below it moves.
fn lines_of(source: &str, span: Span) -> String {
    let start = usize::try_from(span.start).unwrap_or_default();
    let end = usize::try_from(span.end).unwrap_or_default();
    "\n".repeat(
        source
            .get(start..end)
            .unwrap_or_default()
            .matches('\n')
            .count(),
    )
}

struct Converter<'s, 'a> {
    source: &'s str,
    semantic: &'s Semantic<'a>,
    edits: Vec<Edit>,
    /// What each imported binding reads as.
    bindings: HashMap<SymbolId, String>,
    exports: String,
    imports: String,
    count: usize,
}

impl<'a> Converter<'_, 'a> {
    fn statement(&mut self, statement: &Statement<'a>) {
        match statement {
            Statement::ImportDeclaration(declaration) => self.import(declaration),
            Statement::ExportDeclaration(declaration) => self.export_declaration(declaration),
            Statement::ExportNamedDeclaration(declaration) => self.export_named(declaration),
            Statement::ExportFromDeclaration(declaration) => self.export_from(declaration),
            Statement::ExportDefaultDeclaration(declaration) => {
                self.export_default(declaration.span, &declaration.declaration);
            }
            Statement::ExportAllDeclaration(declaration) => {
                let variable = self.require(
                    declaration.source.value.as_str().unwrap_or_default(),
                    &[],
                    declaration.with_clause.as_deref(),
                );
                match &declaration.exported {
                    Some(name) => self.export(&export_name(name), &variable),
                    None => {
                        let _ = write!(self.imports, "{EXPORT_ALL}({variable});");
                    }
                }
                self.blank(declaration.span);
            }
            _ => {}
        }
    }

    fn blank(&mut self, span: Span) {
        self.edits.push((span, lines_of(self.source, span)));
    }

    fn export(&mut self, name: &str, value: &str) {
        let _ = write!(
            self.exports,
            "{EXPORT_NAME}({}, () => {value});",
            quoted(name)
        );
    }

    /// Imports a module, and the variable that holds it.
    fn require(
        &mut self,
        specifier: &str,
        imported: &[String],
        clause: Option<&WithClause<'_>>,
    ) -> String {
        let variable = format!("__vite_ssr_import_{}__", self.count);
        self.count += 1;
        let _ = write!(
            self.imports,
            "const {variable} = await {IMPORT}({}{});",
            quoted(specifier),
            meta_of(imported, clause)
        );
        variable
    }

    fn import(&mut self, declaration: &ImportDeclaration<'a>) {
        let mut imported = Vec::new();
        let mut reads = Vec::new();
        let variable_to_be = format!("__vite_ssr_import_{}__", self.count);
        for specifier in declaration.specifiers.iter().flatten() {
            match specifier {
                ImportDeclarationSpecifier::ImportSpecifier(named) => {
                    let name = named.imported.name().to_string();
                    reads.push((named.local.symbol_id(), member(&variable_to_be, &name)));
                    imported.push(name);
                }
                ImportDeclarationSpecifier::ImportDefaultSpecifier(default) => {
                    reads.push((
                        default.local.symbol_id(),
                        member(&variable_to_be, "default"),
                    ));
                    imported.push("default".to_owned());
                }
                ImportDeclarationSpecifier::ImportNamespaceSpecifier(namespace) => {
                    reads.push((namespace.local.symbol_id(), variable_to_be.clone()));
                }
            }
        }
        let variable = self.require(
            declaration.source.value.as_str().unwrap_or_default(),
            &imported,
            declaration.with_clause.as_deref(),
        );
        debug_assert_eq!(variable, variable_to_be);
        self.bindings.extend(reads);
        self.blank(declaration.span);
    }

    fn export_declaration(&mut self, declaration: &ExportDeclaration<'a>) {
        // `export ` goes; the declaration stays where it is, which hoists a function
        let inner = &declaration.declaration;
        self.edits.push((
            Span::new(declaration.span.start, inner.span().start),
            String::new(),
        ));
        self.declared(inner);
    }

    fn export_named(&mut self, declaration: &ExportNamedDeclaration<'a>) {
        for specifier in &declaration.specifiers {
            let value = self.local_value(&specifier.local);
            self.export(&export_name(&specifier.exported), &value);
        }
        self.blank(declaration.span);
    }

    fn export_from(&mut self, declaration: &ExportFromDeclaration<'a>) {
        let wanted: Vec<String> = declaration
            .specifiers
            .iter()
            .map(|specifier| specifier.local.name().to_string())
            .collect();
        let variable = self.require(
            declaration.source.value.as_str().unwrap_or_default(),
            &wanted,
            declaration.with_clause.as_deref(),
        );
        for specifier in &declaration.specifiers {
            let value = member(&variable, &specifier.local.name());
            self.export(&export_name(&specifier.exported), &value);
        }
        self.blank(declaration.span);
    }

    /// What a local name reads as: itself, or the import it is.
    fn local_value(&self, name: &ModuleExportName<'a>) -> String {
        let import = match name {
            ModuleExportName::IdentifierReference(identifier) => self
                .semantic
                .scoping()
                .get_reference(identifier.reference_id())
                .symbol_id()
                .and_then(|symbol| self.bindings.get(&symbol)),
            _ => None,
        };
        import.cloned().unwrap_or_else(|| name.name().to_string())
    }

    fn declared(&mut self, declaration: &Declaration<'a>) {
        let mut names = Vec::new();
        match declaration {
            Declaration::VariableDeclaration(variables) => {
                for declarator in &variables.declarations {
                    names.extend(
                        declarator
                            .id
                            .get_binding_identifiers()
                            .into_iter()
                            .map(|identifier| identifier.name.to_string()),
                    );
                }
            }
            Declaration::FunctionDeclaration(function) => {
                names.extend(function.id.iter().map(|id| id.name.to_string()));
            }
            Declaration::ClassDeclaration(class) => {
                names.extend(class.id.iter().map(|id| id.name.to_string()));
            }
            _ => {}
        }
        for name in names {
            self.export(&name, &name);
        }
    }

    fn export_default(&mut self, span: Span, declaration: &ExportDefaultDeclarationKind<'a>) {
        let named = match declaration {
            ExportDefaultDeclarationKind::FunctionDeclaration(function) => {
                function.id.as_ref().map(|id| id.name.to_string())
            }
            ExportDefaultDeclarationKind::ClassDeclaration(class) => {
                class.id.as_ref().map(|id| id.name.to_string())
            }
            _ => None,
        };
        let prefix = Span::new(span.start, declaration.span().start);
        if let Some(name) = named {
            // A named function or class is a declaration, and a declaration hoists
            self.edits.push((prefix, String::new()));
            self.export("default", &name);
            return;
        }
        let is_declaration = matches!(
            declaration,
            ExportDefaultDeclarationKind::FunctionDeclaration(_)
                | ExportDefaultDeclarationKind::ClassDeclaration(_)
        );
        self.edits
            .push((prefix, format!("const {DEFAULT_VALUE} = ")));
        if is_declaration {
            // A declaration needs no semicolon; the expression it became does
            self.edits.push((
                Span::new(declaration.span().end, declaration.span().end),
                ";".to_owned(),
            ));
        }
        self.export("default", DEFAULT_VALUE);
    }

    /// Replaces every use of every imported name.
    fn uses(&mut self) {
        let nodes = self.semantic.nodes();
        let mut found = Vec::new();
        for (symbol, value) in &self.bindings {
            for reference in self.semantic.symbol_references(*symbol) {
                let node = reference.node_id();
                let span = nodes.get_node(node).kind().span();
                let text = match nodes.parent_kind(node) {
                    // An export is defined by its own statement
                    AstKind::ExportSpecifier(_) => continue,
                    AstKind::ObjectProperty(property) if property.shorthand => {
                        let name = self.semantic.scoping().symbol_name(*symbol);
                        format!("{name}: {value}")
                    }
                    AstKind::CallExpression(call) if call.callee.span() == span => {
                        format!("(0,{value})")
                    }
                    AstKind::TaggedTemplateExpression(tagged) if tagged.tag.span() == span => {
                        format!("(0,{value})")
                    }
                    _ => value.clone(),
                };
                found.push((span, text));
            }
        }
        self.edits.extend(found);
    }
}

/// `import.meta` and `import(...)` anywhere in the code.
struct Specials {
    edits: Vec<Edit>,
}

impl<'a> Visit<'a> for Specials {
    fn visit_import_meta(&mut self, meta: &ImportMeta) {
        self.edits.push((meta.span, IMPORT_META.to_owned()));
    }

    fn visit_import_expression(&mut self, import: &ImportExpression<'a>) {
        self.edits.push((
            Span::new(import.span.start, import.source.span().start),
            format!("{DYNAMIC_IMPORT}("),
        ));
        walk::walk_import_expression(self, import);
    }
}

/// `source`, a module of ES syntax, as the body of an async function in the function format.
///
/// # Errors
///
/// When the code does not parse, or an edit lands where the code is not.
pub(crate) fn to_function_format(id: &ModuleId, source: &str) -> Result<String> {
    let failed = |message: &str| Error::Transform {
        id: id.to_string(),
        message: message.to_owned(),
    };
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, source, SourceType::mjs()).parse();
    let is_broken = parsed.fatal_error || !parsed.diagnostics.is_empty();
    if is_broken {
        return Err(failed("the served code does not parse"));
    }
    let semantic = SemanticBuilder::new()
        .with_build_nodes(true)
        .build(&parsed.program)
        .semantic;
    let mut converter = Converter {
        source,
        semantic: &semantic,
        edits: Vec::new(),
        bindings: HashMap::new(),
        exports: String::new(),
        imports: String::new(),
        count: 0,
    };
    for statement in &parsed.program.body {
        converter.statement(statement);
    }
    converter.uses();
    let mut specials = Specials { edits: Vec::new() };
    specials.visit_program(&parsed.program);
    let header = format!("{}{}", converter.exports, converter.imports);
    let mut edits = converter.edits;
    edits.extend(specials.edits);
    edits.extend(classes::tracking(source, &parsed.program));
    let body = splice(source, edits).ok_or_else(|| failed("bad edit position"))?;
    let forwarding = forward::forwarding(&parsed.program);
    Ok(format!("{forwarding}{header}{body}"))
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::PathBuf;

    use crate::code::transform::function_format::to_function_format;
    use crate::module_id::ModuleId;

    fn fixtures() -> PathBuf {
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/function-format")
    }

    fn convert(source: &str) -> String {
        let id: ModuleId = serde_json::from_str(r#""C:/p/main.js""#).unwrap();
        to_function_format(&id, source).unwrap_or_else(|error| panic!("{error}: {source}"))
    }

    /// Every `<name>.input` of the fixtures becomes `<name>.output`; `BLESS=1` writes them, which
    /// a change of the format asks to be read again.
    #[test]
    fn every_fixture_converts_to_its_expected_output() {
        let mut checked = 0;
        for entry in fs::read_dir(fixtures()).unwrap() {
            let input = entry.unwrap().path();
            let Some(name) = input.file_name().and_then(|name| name.to_str()) else {
                continue;
            };
            let Some(stem) = name.strip_suffix(".input") else {
                continue;
            };
            let output = input.with_file_name(format!("{stem}.output"));
            let converted = convert(&fs::read_to_string(&input).unwrap());
            if std::env::var_os("BLESS").is_some() {
                fs::write(&output, &converted).unwrap();
            }
            let expected = fs::read_to_string(&output).unwrap_or_default();
            assert_eq!(converted, expected, "{stem}");
            checked += 1;
        }
        assert!(checked >= 10, "{checked}");
    }

    #[test]
    fn a_top_level_class_tells_the_evaluator_of_its_instances_and_its_newest_version() {
        let converted = convert(
            "class Panel { #secret = 1; title = \"one\"; }
class Plain { name = 1; }",
        );
        // Tracked as each instance is built, and flagged when it holds a #private member
        assert!(
            converted.contains("__vite_ssr_track__(this,\"Panel\",true)"),
            "{converted}"
        );
        assert!(
            converted.contains("__vite_ssr_track__(this,\"Plain\",false)"),
            "{converted}"
        );
        // Its public field is filled in on an instance that lacks it, from its own initializer
        assert!(converted
            .contains("if(!(\"name\" in __vite_ssr_instance__)){__vite_ssr_instance__[\"name\"]=(function(){return (1);}).call(__vite_ssr_instance__);}"));
        // And the newest class is told after its declaration
        assert!(
            converted.contains("__vite_ssr_class__(\"Panel\", Panel)"),
            "{converted}"
        );
        // Asking `typeof` first, so an evaluator without the helpers sees no change
        assert!(converted.contains("typeof __vite_ssr_class__===\"function\""));
    }

    #[test]
    fn no_line_moves() {
        for entry in fs::read_dir(fixtures()).unwrap() {
            let input = entry.unwrap().path();
            if !input.to_string_lossy().ends_with(".input") {
                continue;
            }
            let source = fs::read_to_string(&input).unwrap();
            let converted = convert(&source);
            assert_eq!(
                source.matches('\n').count(),
                converted.matches('\n').count(),
                "{}",
                input.display()
            );
        }
    }
}
