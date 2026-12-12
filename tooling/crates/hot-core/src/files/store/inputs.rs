//! The files a compiled module was made from besides its own, as its compiler named them.

use std::collections::hash_map::DefaultHasher;
use std::collections::{HashMap, HashSet};
use std::hash::{Hash, Hasher};

use crate::module_id::ModuleId;

/// Each input file and who is made from it.
#[derive(Default)]
pub(super) struct Inputs {
    files: HashMap<ModuleId, Input>,
    /// The files each module is made from, so replacing them reads no other module's.
    made_from: HashMap<ModuleId, Vec<ModuleId>>,
}

/// The hash of an input's contents when last read: Windows reports a change for a file a tool only
/// read, so the contents decide.
#[derive(Default)]
struct Input {
    seen: Option<u64>,
    modules: Vec<ModuleId>,
}

fn digest(file: &ModuleId) -> Option<u64> {
    let contents = std::fs::read(file.as_path()).ok()?;
    let mut hasher = DefaultHasher::new();
    contents.hash(&mut hasher);
    Some(hasher.finish())
}

impl Inputs {
    /// Replaces the inputs of `module`. A file already known is not read again: an edit of it
    /// arrives as an event and is compared with what was seen then, so no edit is taken for what
    /// the modules were made from.
    pub(super) fn set(&mut self, module: &ModuleId, files: Vec<ModuleId>) {
        let kept: HashSet<&ModuleId> = files.iter().collect();
        let before = self.made_from.remove(module).unwrap_or_default();
        for gone in before.iter().filter(|file| !kept.contains(file)) {
            let Some(input) = self.files.get_mut(gone) else {
                continue;
            };
            input.modules.retain(|found| found != module);
            if input.modules.is_empty() {
                self.files.remove(gone);
            }
        }
        for file in &files {
            let input = self.files.entry(file.clone()).or_default();
            if !input.modules.contains(module) {
                input.modules.push(module.clone());
            }
            if input.seen.is_none() {
                input.seen = digest(file);
            }
        }
        if !files.is_empty() {
            self.made_from.insert(module.clone(), files);
        }
    }

    /// The modules made from `file`, if its contents differ from what they were made from.
    pub(super) fn changed(&mut self, file: &ModuleId) -> Vec<ModuleId> {
        let Some(input) = self.files.get_mut(file) else {
            return Vec::new();
        };
        let now = digest(file);
        let is_unchanged = now == input.seen;
        if is_unchanged {
            return Vec::new();
        }
        input.seen = now;
        input.modules.clone()
    }
}
