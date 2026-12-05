//! The files a compiled module was made from besides its own, as its compiler named them.

use std::collections::hash_map::DefaultHasher;
use std::collections::HashMap;
use std::hash::{Hash, Hasher};

use crate::module_id::ModuleId;

/// Each input file and who is made from it.
#[derive(Default)]
pub(super) struct Inputs {
    files: HashMap<ModuleId, Input>,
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
    /// Replaces the inputs of `module`.
    pub(super) fn set(&mut self, module: &ModuleId, files: Vec<ModuleId>) {
        self.files.retain(|_, input| {
            input.modules.retain(|found| found != module);
            !input.modules.is_empty()
        });
        for file in files {
            let seen = digest(&file);
            let input = self.files.entry(file).or_default();
            input.seen = seen;
            input.modules.push(module.clone());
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
