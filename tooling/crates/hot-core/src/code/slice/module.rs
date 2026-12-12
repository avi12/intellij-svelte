//! One module as the slicer reads it: its imports, its top level declarations, and which of them an
//! export needs.

use std::collections::{BTreeMap, BTreeSet, VecDeque};

use crate::code::slice::module::statement::TopLevel;
use crate::module_id::ModuleId;

mod read;
mod statement;

const SCRIPT_EXTENSIONS: [&str; 6] = ["ts", "js", "mts", "mjs", "cts", "svelte"];

/// Which export of a module is asked for.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub(super) enum Export {
    All,
    Named(String),
}

/// How much of a declaration matters.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub(super) enum Depth {
    /// What is evaluated while the module loads; function bodies are not.
    Loaded,
    /// All of it: the declaration is called while a module loads.
    Called,
}

/// An export of another module that a declaration needs.
#[derive(Debug, Clone)]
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

impl Module {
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
