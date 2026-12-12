//! The module graph and hot swap boundary propagation.

use std::collections::{BTreeMap, BTreeSet, HashSet, VecDeque};

use serde::Serialize;

use crate::module_id::ModuleId;

#[derive(Default)]
struct Node {
    imports: BTreeSet<ModuleId>,
    importers: BTreeSet<ModuleId>,
    acceptance: Acceptance,
}

/// The updates a module's code said it takes.
#[derive(Debug, Default)]
pub(crate) struct Acceptance {
    is_self: bool,
    dependencies: BTreeSet<ModuleId>,
}

/// A module to import again, and the module whose accept callbacks receive it (itself when it
/// accepts its own updates).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Boundary {
    /// The module to import again.
    pub id: ModuleId,
    /// The module whose callbacks receive the new version.
    pub accepted_by: ModuleId,
}

/// What the host has to do about a change.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Propagation {
    /// Import the boundaries again after dropping the invalidated modules. No boundaries means
    /// nothing running imports what changed.
    Update {
        boundaries: Vec<Boundary>,
        invalidated: Vec<ModuleId>,
    },
    /// A change reached the entry: start over.
    Restart { invalidated: Vec<ModuleId> },
}

impl Propagation {
    /// The modules the host drops.
    pub(crate) fn invalidated(&self) -> &[ModuleId] {
        match self {
            Self::Update { invalidated, .. } | Self::Restart { invalidated } => invalidated,
        }
    }
}

/// How far up the importers a walk goes.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Climb {
    ToBoundaries,
    /// A restart drops every importer, or a cached one would keep the old module.
    ToEntry,
}

#[derive(Default)]
struct Walk {
    boundaries: Vec<Boundary>,
    invalidated: Vec<ModuleId>,
    is_at_entry: bool,
}

/// The imports between the modules served so far.
pub(crate) struct ModuleGraph {
    entry: ModuleId,
    nodes: BTreeMap<ModuleId, Node>,
}

impl ModuleGraph {
    pub(crate) fn new(entry: ModuleId) -> Self {
        let nodes = BTreeMap::from([(entry.clone(), Node::default())]);
        Self { entry, nodes }
    }

    pub(crate) const fn entry(&self) -> &ModuleId {
        &self.entry
    }

    /// Every module the graph knows.
    pub(crate) fn ids(&self) -> impl Iterator<Item = &ModuleId> {
        self.nodes.keys()
    }

    /// The known modules that are `path` itself or files under it, found without reading the rest
    /// of the graph: ids sort by their text, so those of one folder are neighbours.
    pub(crate) fn ids_within<'a>(
        &'a self,
        path: &'a ModuleId,
    ) -> impl Iterator<Item = &'a ModuleId> {
        self.nodes
            .range(path..)
            .map(|(id, _)| id)
            .take_while(|id| id.as_str().starts_with(path.as_str()))
            .filter(|id| id.is_within(path))
    }

    /// The files the entry imports that are no longer on disk.
    pub(crate) fn removed_from_under_the_entry(&self) -> BTreeSet<ModuleId> {
        let imports = self.nodes.get(&self.entry).map(|node| &node.imports);
        let ids = imports.into_iter().flatten();
        ids.filter(|id| !id.as_path().exists()).cloned().collect()
    }

    /// A file that is off the disk is never read again: each such id of `changed` gives way to the
    /// modules that imported it, which either dropped the import or say that it does not resolve.
    pub(crate) fn answer_for_removed(&self, changed: &mut BTreeSet<ModuleId>) {
        let mut seen = BTreeSet::new();
        while let Some(removed) = changed.iter().find(|id| !id.as_path().exists()).cloned() {
            changed.remove(&removed);
            let importers = self.nodes.get(&removed).map(|node| &node.importers);
            let unseen = importers
                .into_iter()
                .flatten()
                .filter(|id| !seen.contains(*id));
            changed.extend(unseen.cloned());
            seen.insert(removed);
        }
    }

    /// A file that is off the disk imports nothing any more. Left in the graph, its imports would
    /// lead a later change of one of them back to it, and have the host import it again.
    pub(crate) fn release_imports_of_removed(&mut self, changed: &BTreeSet<ModuleId>) {
        for removed in changed.iter().filter(|id| !id.as_path().exists()) {
            self.set_imports(removed, &BTreeSet::new());
        }
    }

    /// Whether `id` is off the disk and no module of the developer's own imports it, so nothing of
    /// it is left to run or to report.
    pub(crate) fn is_gone(&self, id: &ModuleId) -> bool {
        let is_only_the_entry = self.nodes.get(id).is_some_and(|node| {
            node.importers
                .iter()
                .all(|importer| *importer == self.entry)
        });
        is_only_the_entry && *id != self.entry && !id.as_path().exists()
    }

    pub(crate) fn set_imports(&mut self, id: &ModuleId, imports: &BTreeSet<ModuleId>) {
        let node = self.nodes.entry(id.clone()).or_default();
        let is_unchanged = node.imports == *imports;
        if is_unchanged {
            return;
        }
        let previous = std::mem::replace(&mut node.imports, imports.clone());
        for removed in previous.difference(imports) {
            if let Some(target) = self.nodes.get_mut(removed) {
                target.importers.remove(id);
            }
        }
        for added in imports.difference(&previous) {
            self.nodes
                .entry(added.clone())
                .or_default()
                .importers
                .insert(id.clone());
        }
    }

    /// Records that a module takes its own updates, or those of `dependency`.
    pub(crate) fn accept(&mut self, id: &ModuleId, dependency: Option<ModuleId>) {
        let acceptance = &mut self.nodes.entry(id.clone()).or_default().acceptance;
        match dependency {
            Some(dependency) => {
                acceptance.dependencies.insert(dependency);
            }
            None => acceptance.is_self = true,
        }
    }

    /// Forgets what a module accepts, and returns it if there was anything.
    pub(crate) fn take_acceptance(&mut self, id: &ModuleId) -> Option<Acceptance> {
        let acceptance = std::mem::take(&mut self.nodes.get_mut(id)?.acceptance);
        let is_empty = !acceptance.is_self && acceptance.dependencies.is_empty();
        (!is_empty).then_some(acceptance)
    }

    pub(crate) fn restore_acceptance(&mut self, id: &ModuleId, acceptance: Acceptance) {
        self.nodes.entry(id.clone()).or_default().acceptance = acceptance;
    }

    /// Walks from the changed modules up their importers to the nearest self-accepting ones.
    pub(crate) fn propagate(&self, changed: &[ModuleId]) -> Propagation {
        self.settle(None, &changed.iter().collect())
    }

    /// Runs the entry again along with what changed and everything that imports it. Modules the
    /// change does not touch keep running, and keep what they hold.
    pub(crate) fn restart(&self, changed: &[ModuleId]) -> Propagation {
        let walk = self.walk(None, changed.iter().collect(), Climb::ToEntry);
        let mut invalidated = walk.invalidated;
        if !invalidated.contains(&self.entry) {
            invalidated.push(self.entry.clone());
        }
        Propagation::Restart { invalidated }
    }

    /// Continues past a module that gave up on its own update.
    pub(crate) fn invalidate(&self, id: &ModuleId) -> Propagation {
        let importers: VecDeque<&ModuleId> = self
            .nodes
            .get(id)
            .map_or_default(|node| node.importers.iter().collect());
        let is_entry = *id == self.entry;
        if is_entry {
            return Propagation::Restart {
                invalidated: vec![id.clone()],
            };
        }
        if importers.is_empty() {
            return Propagation::Restart {
                invalidated: vec![id.clone(), self.entry.clone()],
            };
        }
        self.settle(Some(id), &importers)
    }

    fn settle<'a>(
        &'a self,
        gave_up: Option<&'a ModuleId>,
        changed: &VecDeque<&'a ModuleId>,
    ) -> Propagation {
        let walk = self.walk(gave_up, changed.clone(), Climb::ToBoundaries);
        if !walk.is_at_entry {
            let Walk {
                boundaries,
                invalidated,
                ..
            } = walk;
            return Propagation::Update {
                boundaries,
                invalidated,
            };
        }
        let everything = self.walk(gave_up, changed.clone(), Climb::ToEntry);
        Propagation::Restart {
            invalidated: everything.invalidated,
        }
    }

    /// `gave_up` is already invalidated and is never a boundary again.
    fn walk<'a>(
        &'a self,
        gave_up: Option<&'a ModuleId>,
        mut queue: VecDeque<&'a ModuleId>,
        climb: Climb,
    ) -> Walk {
        let running = self.reachable();
        let mut seen: HashSet<&ModuleId> = gave_up.into_iter().collect();
        let mut walk = Walk {
            invalidated: gave_up.into_iter().cloned().collect(),
            ..Walk::default()
        };
        while let Some(id) = queue.pop_front() {
            if !seen.insert(id) {
                continue;
            }
            walk.invalidated.push(id.clone());
            let Some(node) = self.nodes.get(id).filter(|_| running.contains(id)) else {
                continue;
            };
            let is_stopping = climb == Climb::ToBoundaries;
            let is_self_boundary = node.acceptance.is_self && is_stopping;
            if is_self_boundary {
                walk.boundaries.push(Boundary {
                    id: id.clone(),
                    accepted_by: id.clone(),
                });
                continue;
            }
            walk.is_at_entry |= *id == self.entry;
            for importer in &node.importers {
                let is_taken =
                    is_stopping && running.contains(importer) && self.takes(importer, id);
                if is_taken {
                    walk.boundaries.push(Boundary {
                        id: id.clone(),
                        accepted_by: importer.clone(),
                    });
                } else {
                    queue.push_back(importer);
                }
            }
        }
        walk
    }

    fn takes(&self, importer: &ModuleId, id: &ModuleId) -> bool {
        self.nodes
            .get(importer)
            .is_some_and(|node| node.acceptance.dependencies.contains(id))
    }

    /// The modules the entry imports, directly or not.
    fn reachable(&self) -> HashSet<&ModuleId> {
        let mut found = HashSet::new();
        let mut stack = vec![&self.entry];
        while let Some(id) = stack.pop() {
            if !found.insert(id) {
                continue;
            }
            if let Some(node) = self.nodes.get(id) {
                stack.extend(&node.imports);
            }
        }
        found
    }
}

#[cfg(test)]
mod tests;
