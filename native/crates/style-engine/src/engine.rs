//! The styled tree: what changed marks what must be styled again, and a flush says what the host
//! needs to hear. Its state is a cache that can be rebuilt from the sheets, the environment and
//! the tree, so an addon holding it can be swapped.

mod flush;
mod numbering;
mod operation;
mod sheets;

use std::collections::{HashMap, HashSet};
use std::hash::{BuildHasher, RandomState};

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
    dirty: IndexSet<u32>,
    known: HashSet<u32>,
    computed: HashMap<u32, ComputedStyle>,
    sent: HashMap<u32, String>,
    sizes: HashMap<u32, BoxSize>,
    watched: HashSet<u32>,
    containers: HashSet<u32>,
    reported: HashSet<String>,
    // Whether any element counts, quotes or is a list item, so what follows it depends on it.
    is_counting: bool,
    // The tops of the trees whose counts may have changed.
    recounted: IndexSet<u32>,
}

impl Engine {
    /// An engine with no sheets and an empty tree.
    pub fn new() -> Self {
        let mut engine = Self::default();
        engine.environment.random_seed = RandomState::new().hash_one(());
        engine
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
        let is_other_language = self.tree.set_language(&host.locale);
        let has_changed = is_other_language || next != self.environment;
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
                if self.is_counting {
                    self.recounted.insert(self.tree.top_of(id));
                }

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
        self.tree.set_surface(surface, children.clone());
        // Those that stay have other siblings now, which only a relational selector reads.
        let is_relational = self.sheets.rules.uses_relational_selectors();
        for id in children {
            let is_worth_styling = is_relational || !self.known.contains(&id);
            if is_worth_styling {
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
        if !is_relational {
            self.dirty.insert(id);
            return;
        }

        let top = self.tree.top_of(id);
        self.dirty.insert(top);
        self.dirty.extend(self.tree.siblings(top));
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
        self.recounted.shift_remove(&id);
        self.known.remove(&id);
        self.computed.remove(&id);
        self.sent.remove(&id);
        self.sizes.remove(&id);
        self.watched.remove(&id);
        self.containers.remove(&id);
    }
}
