//! Imports through a barrel: a module of a side effect free package that only passes names on. A
//! host that serves packages file by file would load everything such a module names, so each import
//! of it is pointed at the file that has the name.

use std::collections::{BTreeSet, HashSet};
use std::path::Path;

use oxc::allocator::Allocator;
use oxc::ast::ast::{ImportDeclaration, ImportDeclarationSpecifier, Statement};
use oxc::parser::Parser;
use oxc::span::SourceType;
use oxc::syntax::module_record::{ExportExportName, ExportImportName, ModuleRecord};

use crate::code::transform::{splice, Edit};
use crate::files::package::Packages;
use crate::files::resolve::{ProjectResolver, Target};
use crate::module_id::ModuleId;

const DEFAULT: &str = "default";
/// The files whose re-exports are read.
const SCRIPTS: [&str; 3] = ["js", "mjs", "ts"];

/// What a name of a module leads to.
#[derive(Debug)]
struct Origin {
    file: ModuleId,
    /// The name it has there; `None` is the whole module.
    name: Option<String>,
}

/// What a module's code gives for one name without looking further.
enum Found {
    /// It has the name itself.
    Own,
    /// It passes on what `specifier` has under `name`, or all of it.
    Passed {
        specifier: String,
        name: Option<String>,
    },
    /// One of these may have it.
    Starred(Vec<String>),
}

fn find(record: &ModuleRecord<'_>, wanted: &str) -> Found {
    let is_wanted = |name: &ExportExportName<'_>| match name {
        ExportExportName::Name(found) => found.name.as_str() == wanted,
        ExportExportName::Default(_) => wanted == DEFAULT,
        ExportExportName::Null => false,
    };
    let passed = record
        .indirect_export_entries
        .iter()
        .find(|entry| is_wanted(&entry.export_name));
    if let Some(entry) = passed {
        let name = match &entry.import_name {
            ExportImportName::Name(found) => Some(found.name.to_string()),
            _ => None,
        };
        let specifier = entry.module_request.as_ref();
        return specifier.map_or(Found::Own, |specifier| Found::Passed {
            specifier: specifier.name.to_string(),
            name,
        });
    }
    let is_own = record
        .local_export_entries
        .iter()
        .any(|entry| is_wanted(&entry.export_name));
    if is_own {
        return Found::Own;
    }
    let stars = record.star_export_entries.iter();
    Found::Starred(
        stars
            .filter_map(|entry| Some(entry.module_request.as_ref()?.name.to_string()))
            .collect(),
    )
}

fn is_script(file: &Path) -> bool {
    file.extension()
        .and_then(|found| found.to_str())
        .is_some_and(|extension| SCRIPTS.contains(&extension))
}

/// What one pruning reads and finds.
struct Pruning<'a> {
    resolver: &'a ProjectResolver,
    /// The modules read to find the names: an edit of one calls for pruning again.
    read: BTreeSet<ModuleId>,
}

impl Pruning<'_> {
    fn target(&self, from: &ModuleId, specifier: &str) -> Option<ModuleId> {
        match self.resolver.resolve(from, specifier) {
            Ok(Target::Project(module)) => Some(module),
            _ => None,
        }
    }

    /// Where `wanted` of `module` comes from.
    fn origin(
        &mut self,
        module: &ModuleId,
        wanted: &str,
        seen: &mut HashSet<ModuleId>,
    ) -> Option<Origin> {
        if !seen.insert(module.clone()) {
            return None;
        }
        let source = std::fs::read_to_string(module.as_path()).ok()?;
        self.read.insert(module.clone());
        let allocator = Allocator::default();
        let source_type = SourceType::from_path(module.as_path()).ok()?;
        let parsed = Parser::new(&allocator, &source, source_type).parse();
        match find(&parsed.module_record, wanted) {
            Found::Own => Some(Origin {
                file: module.clone(),
                name: Some(wanted.to_owned()),
            }),
            Found::Passed { specifier, name } => {
                let target = self.target(module, &specifier)?;
                match name {
                    Some(name) if is_script(target.as_path()) => self.origin(&target, &name, seen),
                    name => Some(Origin { file: target, name }),
                }
            }
            // `export *` passes on no default
            Found::Starred(_) if wanted == DEFAULT => None,
            Found::Starred(specifiers) => specifiers.iter().find_map(|specifier| {
                let target = self.target(module, specifier)?;
                self.origin(&target, wanted, seen)
            }),
        }
    }

    /// The imports that stand for `declaration` of `barrel`; `None` leaves it as it is.
    fn direct(
        &mut self,
        barrel: &ModuleId,
        declaration: &ImportDeclaration<'_>,
        imports: &mut BTreeSet<ModuleId>,
    ) -> Option<String> {
        let specifiers = declaration.specifiers.as_ref()?;
        if specifiers.is_empty() {
            return None;
        }
        let mut statements = String::new();
        let mut targets = Vec::new();
        for specifier in specifiers {
            let (wanted, local) = match specifier {
                ImportDeclarationSpecifier::ImportSpecifier(named) => {
                    (named.imported.name().to_string(), &named.local.name)
                }
                ImportDeclarationSpecifier::ImportDefaultSpecifier(default) => {
                    (DEFAULT.to_owned(), &default.local.name)
                }
                ImportDeclarationSpecifier::ImportNamespaceSpecifier(_) => return None,
            };
            let origin = self.origin(barrel, &wanted, &mut HashSet::new())?;
            // The barrel's own name stays where it is
            let is_the_barrels_own = origin.file == *barrel;
            if is_the_barrels_own {
                return None;
            }
            let from = serde_json::Value::from(origin.file.as_str()).to_string();
            let statement = origin.name.map_or_else(
                || format!("import * as {local} from {from};"),
                |name| {
                    let name = serde_json::Value::from(name);
                    format!("import {{ {name} as {local} }} from {from};")
                },
            );
            statements.push_str(&statement);
            targets.push(origin.file);
        }
        imports.extend(targets);
        Some(statements)
    }
}

/// Code with its imports of barrels made direct.
pub(crate) struct Pruned {
    pub(crate) code: String,
    /// The barrels no import names any more, and what the imports name instead.
    pub(crate) removed: BTreeSet<ModuleId>,
    pub(crate) added: BTreeSet<ModuleId>,
    /// The modules read to find the names.
    pub(crate) read: BTreeSet<ModuleId>,
}

/// Prunes the served `code`, whose specifiers are ids; `None` when it imports no barrel.
pub(crate) fn prune(code: &str, resolver: &ProjectResolver, packages: &Packages) -> Option<Pruned> {
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, code, SourceType::mjs()).parse();
    let mut pruning = Pruning {
        resolver,
        read: BTreeSet::new(),
    };
    let mut edits: Vec<Edit> = Vec::new();
    let mut removed = BTreeSet::new();
    let mut kept = BTreeSet::new();
    let mut added = BTreeSet::new();
    for statement in &parsed.program.body {
        let Statement::ImportDeclaration(declaration) = statement else {
            continue;
        };
        let Some(specifier) = declaration.source.value.as_str() else {
            continue;
        };
        let file = Path::new(specifier);
        let is_candidate = file.is_absolute()
            && is_script(file)
            && packages
                .package_of(file)
                .is_some_and(|package| package.is_side_effect_free && !package.is_plain);
        if !is_candidate {
            continue;
        }
        let Ok(barrel) = ModuleId::from_path(file) else {
            continue;
        };
        match pruning.direct(&barrel, declaration, &mut added) {
            Some(statements) => {
                removed.insert(barrel);
                edits.push((declaration.span, statements));
            }
            None => {
                kept.insert(barrel);
            }
        }
    }
    if edits.is_empty() {
        return None;
    }
    removed.retain(|barrel| !kept.contains(barrel));
    Some(Pruned {
        code: splice(code, edits)?,
        removed,
        added,
        read: pruning.read,
    })
}
