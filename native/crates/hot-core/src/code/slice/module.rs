//! One module as the slicer reads it: its imports, its top level declarations, and which of them an
//! export needs.

use std::collections::{BTreeMap, BTreeSet, VecDeque};

use oxc::allocator::Allocator;
use oxc::ast::ast::{
    BindingPattern, Declaration, ExportDefaultDeclarationKind, ImportDeclarationSpecifier, Program,
    Statement,
};
use oxc::ast_visit::Visit;
use oxc::parser::Parser;
use oxc::span::{GetSpan, SourceType, Span};

use crate::code::slice::references::References;
use crate::error::{Error, Result};
use crate::module_id::ModuleId;

const SCRIPT_EXTENSIONS: [&str; 6] = ["ts", "js", "mts", "mjs", "cts", "svelte"];
const COMPONENT_EXTENSION: &str = "svelte";
const DEFAULT_EXPORT: &str = "default";
const SCRIPT_OPEN: &str = "<script";
const SCRIPT_CLOSE: &str = "</script>";
const MODULE_ATTRIBUTE: &str = "module";

/// Which export of a module is asked for.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub(super) enum Export {
    All,
    Named(String),
}

/// How much of a declaration matters.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub(super) enum Depth {
    /// What is evaluated while the module loads; function bodies are not.
    Loaded,
    /// All of it: the declaration is called while a module loads.
    Called,
}

/// An export of another module that a declaration needs.
#[derive(Debug)]
pub(super) struct Use {
    pub(super) specifier: String,
    pub(super) export: Export,
    pub(super) depth: Depth,
}

/// What an export of one module is made from.
#[derive(Debug, Default)]
pub(super) struct Sliced {
    /// Declaration text by its position in the module.
    pub(super) slices: Vec<(u32, String)>,
    pub(super) uses: Vec<Use>,
}

#[derive(Debug, Clone)]
struct Imported {
    specifier: String,
    export: Export,
}

/// A top level statement: its text, the bodies in it that do not run at load, and what it names.
#[derive(Debug)]
struct TopLevel {
    position: u32,
    text: String,
    bodies: Vec<Span>,
    loaded: BTreeSet<(String, Depth)>,
    all: BTreeSet<String>,
}

/// A parsed module.
#[derive(Debug, Default)]
pub(super) struct Module {
    /// Every import statement as written: which modules and which names.
    pub(super) imports: Vec<String>,
    pub(super) specifiers: Vec<String>,
    statements: Vec<TopLevel>,
    declared: BTreeMap<String, usize>,
    imported: BTreeMap<String, Imported>,
    exported: BTreeMap<String, String>,
    reexported: BTreeMap<String, Imported>,
    stars: Vec<String>,
    /// Statements that run when the module loads and declare nothing, such as `configure()`.
    effects: Vec<usize>,
}

/// Whether the slicer can read the file.
pub(super) fn is_script(id: &ModuleId) -> bool {
    id.as_path()
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| SCRIPT_EXTENSIONS.contains(&extension))
}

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
            .split_once(
                ">
",
            )
            .or_else(|| {
                script.split_once(
                    ">
",
                )
            });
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
    /// Reads and parses a module.
    pub(super) fn read(id: &ModuleId) -> Result<Self> {
        let path = id.as_path();
        let source = std::fs::read_to_string(path).map_err(|source| Error::file(path, source))?;
        let is_component = path
            .extension()
            .is_some_and(|extension| extension == COMPONENT_EXTENSION);
        let mut module = Self::default();
        if !is_component {
            parse(id, &source, |program| module.read_program(program, &source))?;
            return Ok(module);
        }
        let scripts = scripts_of(&source);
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

    /// The declarations `export` is made from, and what they take from other modules.
    pub(super) fn slice(&self, export: &Export, depth: Depth) -> Sliced {
        let mut sliced = Sliced::default();
        let mut queue: VecDeque<(usize, Depth)> = VecDeque::new();
        match export {
            Export::All => {
                let locals = self.exported.values();
                for local in locals {
                    self.need(local, depth, &mut queue, &mut sliced);
                }
                queue.extend(self.effects.iter().map(|index| (*index, depth)));
                let passed_on = self.reexported.values();
                sliced.uses.extend(passed_on.map(|imported| Use {
                    specifier: imported.specifier.clone(),
                    export: imported.export.clone(),
                    depth,
                }));
            }
            Export::Named(name) => self.named(name, depth, &mut queue, &mut sliced),
        }
        let mut seen = BTreeSet::new();
        while let Some((index, depth)) = queue.pop_front() {
            let Some(statement) = self.statements.get(index) else {
                continue;
            };
            if !seen.insert((index, depth)) {
                continue;
            }
            sliced
                .slices
                .push((statement.position, statement.sliced_text(depth)));
            let names: Vec<(&String, Depth)> = match depth {
                Depth::Loaded => statement
                    .loaded
                    .iter()
                    .map(|(name, depth)| (name, *depth))
                    .collect(),
                Depth::Called => statement
                    .all
                    .iter()
                    .map(|name| (name, Depth::Called))
                    .collect(),
            };
            for (name, depth) in names {
                self.need(name, depth, &mut queue, &mut sliced);
            }
        }
        sliced
    }

    fn named(
        &self,
        name: &str,
        depth: Depth,
        queue: &mut VecDeque<(usize, Depth)>,
        sliced: &mut Sliced,
    ) {
        if let Some(local) = self.exported.get(name) {
            self.need(local, depth, queue, sliced);
            return;
        }
        if let Some(imported) = self.reexported.get(name) {
            sliced.uses.push(Use {
                specifier: imported.specifier.clone(),
                export: imported.export.clone(),
                depth,
            });
            return;
        }
        sliced.uses.extend(self.stars.iter().map(|specifier| Use {
            specifier: specifier.clone(),
            export: Export::Named(name.to_owned()),
            depth,
        }));
    }

    /// A local name is needed: its declaration here, or the export it was imported from.
    fn need(
        &self,
        name: &str,
        depth: Depth,
        queue: &mut VecDeque<(usize, Depth)>,
        sliced: &mut Sliced,
    ) {
        if let Some(index) = self.declared.get(name) {
            queue.push_back((*index, depth));
            return;
        }
        if let Some(imported) = self.imported.get(name) {
            sliced.uses.push(Use {
                specifier: imported.specifier.clone(),
                export: imported.export.clone(),
                depth,
            });
        }
    }
}

impl TopLevel {
    /// The statement's text, without the bodies that do not run at load.
    fn sliced_text(&self, depth: Depth) -> String {
        let is_called = depth == Depth::Called;
        if is_called {
            return self.text.clone();
        }
        let mut kept = String::with_capacity(self.text.len());
        let mut from = 0;
        for body in &self.bodies {
            let start = offset(body.start, self.position);
            kept.push_str(self.text.get(from..start).unwrap_or_default());
            from = offset(body.end, self.position);
        }
        kept.push_str(self.text.get(from..).unwrap_or_default());
        kept
    }
}

/// A name or specifier as text; one with a lone surrogate names no file and no binding.
fn text_of(value: Option<&str>) -> String {
    value.unwrap_or_default().to_owned()
}

/// A position in the module as one in the statement that starts at `start`.
fn offset(position: u32, start: u32) -> usize {
    usize::try_from(position.saturating_sub(start)).unwrap_or_default()
}

fn span_text(code: &str, span: Span) -> &str {
    code.get(offset(span.start, 0)..offset(span.end, 0))
        .unwrap_or_default()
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
