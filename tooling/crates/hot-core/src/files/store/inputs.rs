//! The files a compiled module was made from besides its own, as its compiler named them.

use std::collections::{HashMap, HashSet};

use crate::files::digest::digest;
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

fn read_digest(file: &ModuleId) -> Option<u64> {
    std::fs::read(file.as_path())
        .ok()
        .map(|contents| digest(&contents))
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
        // A compiler names the same files for many modules: each is kept as the id already known,
        // so the text of a path is held once however many modules are made from it
        let mut shared = Vec::with_capacity(files.len());
        for file in files {
            let known = self.files.get_key_value(&file).map(|(id, _)| id.clone());
            let file = known.unwrap_or(file);
            let input = self.files.entry(file.clone()).or_default();
            if !input.modules.contains(module) {
                input.modules.push(module.clone());
            }
            if input.seen.is_none() {
                input.seen = read_digest(&file);
            }
            shared.push(file);
        }
        if !shared.is_empty() {
            self.made_from.insert(module.clone(), shared);
        }
    }

    /// The modules made from `file`, if its contents differ from what they were made from.
    pub(super) fn changed(&mut self, file: &ModuleId) -> Vec<ModuleId> {
        let Some(input) = self.files.get_mut(file) else {
            return Vec::new();
        };
        let now = read_digest(file);
        let is_unchanged = now == input.seen;
        if is_unchanged {
            return Vec::new();
        }
        input.seen = now;
        input.modules.clone()
    }
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use crate::files::store::inputs::Inputs;
    use crate::module_id::ModuleId;

    fn id(path: &str) -> ModuleId {
        ModuleId::from_path(Path::new(path)).unwrap()
    }

    #[test]
    fn a_file_many_modules_are_made_from_is_held_once() {
        const MODULES: usize = 50;
        let files = ["C:/p/a.ts", "C:/p/b.ts", "C:/p/c.ts"];
        let mut inputs = Inputs::default();
        for i in 0..MODULES {
            let module = id(&format!("C:/p/m{i}.svelte"));
            // Each answer names its inputs anew, as the host's messages do
            inputs.set(&module, files.iter().map(|file| id(file)).collect());
            inputs.set(&module, files.iter().map(|file| id(file)).collect());
        }
        let first = &inputs.made_from[&id("C:/p/m0.svelte")];
        for named in inputs.made_from.values() {
            assert!(named
                .iter()
                .zip(first)
                .all(|(one, other)| one.shares_text_with(other)));
        }
        for (file, input) in &inputs.files {
            assert!(first.iter().any(|known| known.shares_text_with(file)));
            assert_eq!(input.modules.len(), MODULES);
        }
        assert_eq!(inputs.files.len(), files.len());
    }
}
