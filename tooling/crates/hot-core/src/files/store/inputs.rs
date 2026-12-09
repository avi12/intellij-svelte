//! The files a compiled module was made from besides its own, as its compiler named them.

use std::collections::hash_map::DefaultHasher;
use std::collections::HashMap;
use std::hash::{Hash, Hasher};
use std::time::SystemTime;

use crate::module_id::ModuleId;

/// Each input file and who is made from it.
#[derive(Default)]
pub(super) struct Inputs {
    files: HashMap<ModuleId, Input>,
    /// What each file was last read as, so one that many modules are made from is read once.
    read: HashMap<ModuleId, (Stamp, u64)>,
}

/// What tells whether a file was written since it was read.
type Stamp = (u64, SystemTime);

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

fn stamp(file: &ModuleId) -> Option<Stamp> {
    let found = file.as_path().metadata().ok()?;
    Some((found.len(), found.modified().ok()?))
}

impl Inputs {
    fn digest_of(&mut self, file: &ModuleId) -> Option<u64> {
        let now = stamp(file)?;
        let known = self.read.get(file).filter(|(then, _)| *then == now);
        if let Some((_, seen)) = known {
            return Some(*seen);
        }
        let seen = digest(file)?;
        self.read.insert(file.clone(), (now, seen));
        Some(seen)
    }

    /// Replaces the inputs of `module`.
    pub(super) fn set(&mut self, module: &ModuleId, files: Vec<ModuleId>) {
        self.files.retain(|_, input| {
            input.modules.retain(|found| found != module);
            !input.modules.is_empty()
        });
        for file in files {
            let seen = self.digest_of(&file);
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
