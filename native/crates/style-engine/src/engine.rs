//! The styled tree: what changed marks what must be styled again, and a flush says what the host
//! needs to hear. Its state is a cache that can be rebuilt from the sheets, the environment and
//! the tree, so an addon holding it can be swapped.

mod flush;
mod operation;
mod sheets;

use std::collections::{HashMap, HashSet};

use indexmap::IndexSet;

use crate::cascade::{BoxSize, ComputedStyle};
use crate::environment::{Environment, HostEnvironment};
use crate::model::tree::Tree;
use crate::selectors::parts::{HostState, HostStates};
use sheets::Sheets;

pub use operation::Operation;
pub use sheets::Source;

// What a stylesheet's selectors and the element's own declarations read.
const STYLE_INPUTS: [&str; 8] = [
    "class",
    "style",
    "id",
    "isEnabled",
    "isSelected",
    "isIndeterminate",
    "selectedIndex",
    "value",
];

/// What a flush changed.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct FlushResult {
    /// Each element's new `style` JSON, `None` to take it back.
    pub styles: Vec<(u32, Option<String>)>,
    /// Elements whose `state` events are wanted.
    pub states_wanted: Vec<u32>,
    /// Roots styled for the first time: their size is wanted.
    pub roots: Vec<u32>,
    /// Containers styled for the first time: their size is wanted.
    pub containers: Vec<u32>,
    /// What is wrong, each message once per engine.
    pub problems: Vec<String>,
}

/// The engine.
#[derive(Debug, Default)]
pub struct Engine {
    tree: Tree,
    sheets: Sheets,
    environment: Environment,
    surfaces: HashMap<String, Vec<u32>>,
    dirty: IndexSet<u32>,
    known: HashSet<u32>,
    computed: HashMap<u32, ComputedStyle>,
    sent: HashMap<u32, String>,
    sizes: HashMap<u32, BoxSize>,
    watched: HashSet<u32>,
    containers: HashSet<u32>,
    reported: HashSet<String>,
}

impl Engine {
    /// An engine with no sheets and an empty tree.
    pub fn new() -> Self {
        Self::default()
    }

    /// Registers or replaces stylesheets, reading them in parallel.
    pub fn set_stylesheets(&mut self, sources: &[Source<'_>]) {
        self.sheets.set_all(sources);
        self.invalidate_all();
    }

    /// Forgets a stylesheet.
    pub fn remove_stylesheet(&mut self, file: &str) {
        if self.sheets.remove(file) {
            self.invalidate_all();
        }
    }

    /// Takes the host's report of the user's setup.
    pub fn set_environment(&mut self, host: &HostEnvironment) {
        let mut next = self.environment.clone();
        next.apply_host(host);
        let has_changed = next != self.environment;
        if has_changed {
            self.environment = next;
            self.invalidate_all();
        }
    }

    /// Whether the IDE's theme is dark.
    pub fn set_dark(&mut self, is_dark: bool) {
        let has_changed = self.environment.is_dark != is_dark;
        if has_changed {
            self.environment.is_dark = is_dark;
            self.invalidate_all();
        }
    }

    /// Records a size the host reported.
    pub fn resize(&mut self, id: u32, size: BoxSize) {
        let before = self.sizes.insert(id, size);
        let has_changed = before != Some(size);
        let is_styled = self.known.contains(&id);
        let is_worth_styling = has_changed && is_styled;
        if is_worth_styling {
            self.invalidate(id);
        }
    }

    /// Records the states the host reported.
    pub fn set_states(&mut self, id: u32, states: &[HostState]) {
        if self.known.contains(&id) {
            self.tree.set_states(id, HostStates::from_states(states));
            self.invalidate(id);
        }
    }

    /// Follows a batch of tree changes.
    pub fn apply(&mut self, ops: Vec<Operation>) {
        for operation in ops {
            self.apply_one(operation);
        }
    }

    fn apply_one(&mut self, operation: Operation) {
        match operation {
            Operation::Create { id, tag } => self.tree.create(id, &tag),
            Operation::Set { id, name, value } => {
                let is_input = self.is_style_input(&name);
                self.tree.set_attribute(id, &name, value);
                if is_input {
                    self.invalidate(id);
                }
            }
            Operation::Unset { id, name } => {
                self.tree.remove_attribute(id, &name);
                if self.is_style_input(&name) {
                    self.invalidate(id);
                }
            }
            Operation::Children { id, children } => {
                self.tree.set_children(id, children);
                self.invalidate_new_children(id);
                if self.sheets.rules.uses_relational_selectors() {
                    self.invalidate(id);
                }
            }
            Operation::Surface { surface, children } => self.set_surface(&surface, children),
            Operation::Listen { .. } | Operation::Unlisten { .. } => {}
            Operation::Dispose { id } => self.forget(id),
        }
    }

    // Whether a change of the attribute can change a style.
    fn is_style_input(&self, name: &str) -> bool {
        STYLE_INPUTS.contains(&name) || self.sheets.rules.reads_attribute(name)
    }

    fn set_surface(&mut self, surface: &str, children: Vec<u32>) {
        let before = self.surfaces.insert(surface.to_owned(), children.clone());
        for lost in before.into_iter().flatten() {
            if let Some(node) = self.tree.node_mut(lost) {
                node.surface = None;
            }
        }

        for id in children {
            if let Some(node) = self.tree.node_mut(id) {
                node.surface = Some(surface.to_owned());
                node.parent = None;
            }

            if !self.known.contains(&id) {
                self.invalidate(id);
            }
        }
    }

    fn invalidate_new_children(&mut self, id: u32) {
        let fresh: Vec<u32> = self
            .tree
            .children(id)
            .iter()
            .copied()
            .filter(|child| !self.known.contains(child))
            .collect();
        for child in fresh {
            self.invalidate(child);
        }
    }

    // With `:has()`, a change anywhere may restyle anything above it.
    fn invalidate(&mut self, id: u32) {
        if !self.tree.contains(id) {
            return;
        }

        let is_relational = self.sheets.rules.uses_relational_selectors();
        let target = if is_relational {
            self.tree.top_of(id)
        } else {
            id
        };
        self.dirty.insert(target);
    }

    fn invalidate_all(&mut self) {
        let mut known: Vec<u32> = self.known.iter().copied().collect();
        known.sort_unstable();
        for id in known {
            self.invalidate(id);
        }
    }

    fn has_dirty_ancestor(&self, id: u32, dirty: &IndexSet<u32>) -> bool {
        let mut current = self.tree.parent(id);
        while let Some(above) = current {
            if dirty.contains(&above) {
                return true;
            }

            current = self.tree.parent(above);
        }

        false
    }

    fn is_in_surface(&self, id: u32) -> bool {
        self.tree
            .node(self.tree.top_of(id))
            .is_some_and(|node| node.surface.is_some())
    }

    fn forget(&mut self, id: u32) {
        self.tree.remove(id);
        self.dirty.shift_remove(&id);
        self.known.remove(&id);
        self.computed.remove(&id);
        self.sent.remove(&id);
        self.sizes.remove(&id);
        self.watched.remove(&id);
        self.containers.remove(&id);
    }
}
