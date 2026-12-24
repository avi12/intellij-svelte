//! Makes the classes of a module ones an edit can reach in living instances (the runtime's half is
//! `src/dev/native/classes/registry.ts`):
//! - a private name becomes a symbol of the module and class, so a later version's method reads an
//!   earlier instance; what a private field holds is kept beside the instance, which shows nothing
//!   of it and may be frozen
//! - each field initializer and constructor statement runs under its own mark, and is also a method
//!   that runs it again
//! - the class says what it is made of as it is defined, and the module that it ran to its end
//!
//! Nothing adds a line before the module's last one, which keeps its source map true.

use hot_core::ModuleId;
use oxc::allocator::Allocator;
use oxc::ast::ast::{
    BindingPattern, Class, ClassType, Declaration, ExportDefaultDeclarationKind, Expression,
    Statement, VariableDeclaration,
};
use oxc::parser::{ParseOptions, Parser};
use oxc::span::SourceType;
use url::Url;

use crate::classes::edits::Edits;
use crate::classes::literal::{literal, symbol_of};
use crate::classes::rewrite::{rewrite_class, Rewritten};

mod constructor;
mod edits;
mod fields;
mod literal;
mod privates;
mod rewrite;
mod scope;
mod search;
#[cfg(test)]
mod tests;

/// The name a rewritten module knows the class registry by.
const HELPER: &str = "$$classes";
/// Where the registry is: `CLASSES_KEY` of `src/dev/native/classes/contract.ts`.
const CLASSES_KEY: &str = "svelte-hot.classes";
const SOURCE_MAP_COMMENT: &str = "\n//# sourceMappingURL=";

/// The name a rewritten module knows the private fields of every instance by.
const HELD: &str = "$$held";
/// Where they are: `HELD_KEY` of `src/dev/native/classes/contract.ts`. The first module makes it.
const HELD_KEY: &str = "svelte-hot.held";
/// What gives an object the record of its private fields.
const RECORDS: &str = "((records) => (owner) => { let held = records.get(owner); if (!held) records.set(owner, held = {}); return held; })(new WeakMap())";

/// A class a module declares at its top, with the name it is known by.
struct Declared<'b, 'a> {
    name: &'b str,
    class: &'b Class<'a>,
}

fn add_declared<'b, 'a>(found: &mut Vec<Declared<'b, 'a>>, class: &'b Class<'a>) {
    let is_declaration = class.r#type == ClassType::ClassDeclaration;
    if let Some(id) = class.id.as_ref().filter(|_| is_declaration) {
        let name = id.name.as_str();
        found.push(Declared { name, class });
    }
}

fn add_variables<'b, 'a>(
    found: &mut Vec<Declared<'b, 'a>>,
    declaration: &'b VariableDeclaration<'a>,
) {
    for declarator in &declaration.declarations {
        let (BindingPattern::BindingIdentifier(id), Some(Expression::ClassExpression(class))) =
            (&declarator.id, &declarator.init)
        else {
            continue;
        };
        let name = id.name.as_str();
        found.push(Declared { name, class });
    }
}

fn classes_of<'b, 'a>(body: &'b [Statement<'a>]) -> Vec<Declared<'b, 'a>> {
    let mut found = Vec::new();
    for statement in body {
        match statement {
            Statement::ClassDeclaration(class) => add_declared(&mut found, class),
            Statement::VariableDeclaration(variables) => add_variables(&mut found, variables),
            Statement::ExportDeclaration(export) => match &export.declaration {
                Declaration::ClassDeclaration(class) => add_declared(&mut found, class),
                Declaration::VariableDeclaration(variables) => {
                    add_variables(&mut found, variables);
                }
                _ => {}
            },
            Statement::ExportDefaultDeclaration(export) => {
                if let ExportDefaultDeclarationKind::ClassDeclaration(class) = &export.declaration {
                    add_declared(&mut found, class);
                }
            }
            _ => {}
        }
    }
    found
}

/// The whole module around its rewritten classes. The map's comment has to stay last.
fn assemble(source: &str, edits: &Edits<'_>, classes: &[Rewritten]) -> serde_json::Result<String> {
    let registry = symbol_of(CLASSES_KEY)?;
    let constants: String = classes.iter().map(|each| each.constants.as_str()).collect();
    let is_holding = classes.iter().any(|each| each.is_holding);
    let held = if is_holding {
        format!(
            "const {HELD} = globalThis[{}] ??= {RECORDS};",
            symbol_of(HELD_KEY)?
        )
    } else {
        String::new()
    };
    let code = format!(
        "const {HELPER} = globalThis[{registry}];{held}{constants}{}",
        edits.finish()
    );
    let keys: Vec<&str> = classes.iter().map(|each| each.key.as_str()).collect();
    // A runtime that started before it heard of this brings its instances up to date at `define`
    let ran = format!("{HELPER}.ran?.({});", literal(&keys)?);
    let methods: Vec<&str> = classes
        .iter()
        .flat_map(|each| each.again.iter().map(String::as_str))
        .chain([ran.as_str()])
        .collect();
    let methods = methods.join("\n");
    let map = source
        .rfind(SOURCE_MAP_COMMENT)
        .and_then(|start| source.get(start..));
    let Some(map) = map else {
        return Ok(format!("{code}\n{methods}"));
    };
    let before = code.strip_suffix(map).unwrap_or(&code);
    Ok(format!("{before}\n{methods}{map}"))
}

/// The module with the classes it declares at its top made ones an edit can reach in living
/// instances. `id` tells its classes from another module's. `None` when it declares no class or
/// does not parse, which Node explains better than this would.
pub fn reachable_classes(source: &str, id: &str) -> Option<String> {
    if !source.contains("class") {
        return None;
    }
    let allocator = Allocator::default();
    let options = ParseOptions {
        preserve_parens: false,
        ..ParseOptions::default()
    };
    let parsed = Parser::new(&allocator, source, SourceType::mjs())
        .with_options(options)
        .parse();
    let is_broken = parsed.fatal_error || !parsed.diagnostics.is_empty();
    if is_broken {
        return None;
    }
    let classes = classes_of(&parsed.program.body);
    if classes.is_empty() {
        return None;
    }
    let mut edits = Edits::new(source);
    let rewritten = classes
        .into_iter()
        .map(|found| rewrite_class(&mut edits, id, found.name, found.class))
        .collect::<serde_json::Result<Vec<_>>>();
    let assembled = rewritten.and_then(|rewritten| assemble(source, &edits, &rewritten));
    assembled
        .inspect_err(|error| eprintln!("svelte-hot: {id}: {error}"))
        .ok()
}

/// A served module with its classes made reachable. They are keyed by the URL Node loads the module
/// from.
pub fn finish_module(id: &ModuleId, code: String) -> String {
    let url = Url::from_file_path(id.as_str()).map(String::from);
    let key = url.as_deref().unwrap_or_else(|()| id.as_str());
    reachable_classes(&code, key).unwrap_or(code)
}
