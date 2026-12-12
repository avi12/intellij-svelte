//! Parsing a module's source into its imports, exports and top level statements.

use oxc::allocator::Allocator;
use oxc::ast::ast::{
    BindingPattern, Declaration, ExportDefaultDeclarationKind, ImportDeclarationSpecifier, Program,
    Statement,
};
use oxc::ast_visit::Visit;
use oxc::parser::Parser;
use oxc::span::{GetSpan, SourceType};

use crate::code::slice::module::statement::{span_text, TopLevel};
use crate::code::slice::module::{Export, Imported, Module};
use crate::code::slice::references::References;
use crate::error::{Error, Result};
use crate::module_id::ModuleId;

const COMPONENT_EXTENSION: &str = "svelte";
const DEFAULT_EXPORT: &str = "default";
const SCRIPT_OPEN: &str = "<script";
const SCRIPT_CLOSE: &str = "</script>";
const MODULE_ATTRIBUTE: &str = "module";

/// A component's two scripts: the one that runs when the module loads, and each instance's.
#[derive(Default)]
struct Scripts<'s> {
    module: &'s str,
    instance: &'s str,
}

fn scripts_of(component: &str) -> Scripts<'_> {
    let mut scripts = Scripts::default();
    let tags = component
        .split(SCRIPT_OPEN)
        .skip(1)
        .filter_map(|rest| rest.split_once(SCRIPT_CLOSE));
    for (script, _) in tags {
        // A `>` ends the tag where a line ends; inside `generics="..."` it does not
        let tag = script
            .split_once(">\n")
            .or_else(|| script.split_once(">\r\n"));
        let Some((attributes, body)) = tag.or_else(|| script.split_once('>')) else {
            continue;
        };
        let is_module = attributes
            .split_whitespace()
            .any(|name| name == MODULE_ATTRIBUTE);
        if is_module {
            scripts.module = body;
        } else {
            scripts.instance = body;
        }
    }
    scripts
}

/// Parses `code` and hands the program to `read`.
fn parse(id: &ModuleId, code: &str, read: impl FnOnce(&Program<'_>)) -> Result<()> {
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, code, SourceType::ts()).parse();
    if parsed.fatal_error {
        return Err(Error::Transform {
            id: id.to_string(),
            message: parsed
                .diagnostics
                .iter()
                .map(ToString::to_string)
                .collect::<Vec<_>>()
                .join("; "),
        });
    }
    read(&parsed.program);
    Ok(())
}

impl Module {
    /// The text of a module's file.
    pub(in crate::code::slice) fn source(id: &ModuleId) -> Result<String> {
        let path = id.as_path();
        std::fs::read_to_string(path).map_err(|source| Error::file(path, source))
    }

    /// Parses a module from its text.
    pub(in crate::code::slice) fn parse(id: &ModuleId, source: &str) -> Result<Self> {
        let path = id.as_path();
        let is_component = path
            .extension()
            .is_some_and(|extension| extension == COMPONENT_EXTENSION);
        let mut module = Self::default();
        if !is_component {
            parse(id, source, |program| module.read_program(program, source))?;
            return Ok(module);
        }
        let scripts = scripts_of(source);
        parse(id, scripts.module, |program| {
            module.read_program(program, scripts.module);
        })?;
        // An instance runs only when a component is drawn, so only what it imports matters
        parse(id, scripts.instance, |program| {
            module.read_imports(program, scripts.instance);
        })?;
        Ok(module)
    }

    fn read_imports(&mut self, program: &Program<'_>, code: &str) {
        for statement in &program.body {
            let Statement::ImportDeclaration(import) = statement else {
                continue;
            };
            self.imports
                .push(span_text(code, statement.span()).to_owned());
            self.specifiers.push(text_of(import.source.value.as_str()));
        }
    }

    fn read_program(&mut self, program: &Program<'_>, code: &str) {
        for statement in &program.body {
            self.read_statement(statement, code);
        }
    }

    fn read_statement(&mut self, statement: &Statement<'_>, code: &str) {
        let text = span_text(code, statement.span());
        match statement {
            Statement::ImportDeclaration(import) => {
                let specifier = text_of(import.source.value.as_str());
                self.imports.push(text.to_owned());
                self.specifiers.push(specifier.clone());
                for binding in import.specifiers.iter().flatten() {
                    let export = match binding {
                        ImportDeclarationSpecifier::ImportSpecifier(named) => {
                            Export::Named(named.imported.name().to_string())
                        }
                        ImportDeclarationSpecifier::ImportDefaultSpecifier(_) => {
                            Export::Named(DEFAULT_EXPORT.to_owned())
                        }
                        ImportDeclarationSpecifier::ImportNamespaceSpecifier(_) => Export::All,
                    };
                    self.imported.insert(
                        binding.local().name.to_string(),
                        Imported {
                            specifier: specifier.clone(),
                            export,
                        },
                    );
                }
            }
            Statement::ExportAllDeclaration(export) => {
                let specifier = text_of(export.source.value.as_str());
                self.imports.push(text.to_owned());
                self.specifiers.push(specifier.clone());
                self.stars.push(specifier);
            }
            Statement::ExportFromDeclaration(export) => {
                let specifier = text_of(export.source.value.as_str());
                self.imports.push(text.to_owned());
                self.specifiers.push(specifier.clone());
                for named in &export.specifiers {
                    let imported = Imported {
                        specifier: specifier.clone(),
                        export: Export::Named(named.local.name().to_string()),
                    };
                    self.reexported
                        .insert(named.exported.name().to_string(), imported);
                }
            }
            Statement::ExportNamedDeclaration(export) => {
                for named in &export.specifiers {
                    self.exported.insert(
                        named.exported.name().to_string(),
                        named.local.name().to_string(),
                    );
                }
            }
            Statement::ExportDeclaration(export) => {
                let names = declared_names(&export.declaration);
                for name in &names {
                    self.exported.insert(name.clone(), name.clone());
                }
                self.declare(statement, code, names);
            }
            Statement::ExportDefaultDeclaration(export) => {
                let local = match &export.declaration {
                    ExportDefaultDeclarationKind::Identifier(identifier) => {
                        identifier.name.to_string()
                    }
                    _ => DEFAULT_EXPORT.to_owned(),
                };
                self.exported
                    .insert(DEFAULT_EXPORT.to_owned(), local.clone());
                self.declare(statement, code, vec![local]);
            }
            _ => {
                let names = statement
                    .as_declaration()
                    .map_or_else(Vec::new, declared_names);
                let is_effect = matches!(statement, Statement::ExpressionStatement(_));
                if is_effect {
                    self.effects.push(self.statements.len());
                }
                self.declare(statement, code, names);
            }
        }
    }

    fn declare(&mut self, statement: &Statement<'_>, code: &str, names: Vec<String>) {
        let mut references = References::default();
        references.visit_statement(statement);
        let index = self.statements.len();
        for name in names {
            self.declared.insert(name, index);
        }
        self.statements.push(TopLevel {
            position: statement.span().start,
            text: span_text(code, statement.span()).to_owned(),
            bodies: references.bodies,
            loaded: references.loaded,
            all: references.all,
        });
    }
}

/// A name or specifier as text; one with a lone surrogate names no file and no binding.
fn text_of(value: Option<&str>) -> String {
    value.unwrap_or_default().to_owned()
}

fn declared_names(declaration: &Declaration<'_>) -> Vec<String> {
    match declaration {
        Declaration::VariableDeclaration(variables) => variables
            .declarations
            .iter()
            .flat_map(|declarator| pattern_names(&declarator.id))
            .collect(),
        Declaration::FunctionDeclaration(function) => {
            function.id.iter().map(|id| id.name.to_string()).collect()
        }
        Declaration::ClassDeclaration(class) => {
            class.id.iter().map(|id| id.name.to_string()).collect()
        }
        Declaration::TSEnumDeclaration(enumeration) => vec![enumeration.id.name.to_string()],
        _ => Vec::new(),
    }
}

fn pattern_names(pattern: &BindingPattern<'_>) -> Vec<String> {
    pattern
        .get_binding_identifiers()
        .iter()
        .map(|id| id.name.to_string())
        .collect()
}
