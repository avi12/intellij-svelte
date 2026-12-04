//! A fingerprint of what a project's build descriptor can depend on: which modules the inputs
//! reach and what each of them imports, and the declarations the inputs' exported values are
//! made from, followed across modules. A function's body is left out unless the function runs while
//! the module loads, so editing what a handler does leaves the fingerprint as it was.

use std::collections::hash_map::DefaultHasher;
use std::collections::{BTreeMap, BTreeSet, VecDeque};
use std::hash::{Hash, Hasher};
use std::path::PathBuf;

use crate::code::slice::module::{Depth, Export, Module, Use};
use crate::config::{canonical, Config};
use crate::error::{Error, Result};
use crate::files::resolve::{ProjectResolver, Target};
use crate::module_id::ModuleId;

mod module;
mod references;

/// What is still to be read: a module's export, and how much of it.
type Wanted = (ModuleId, Export, Depth);

struct Slicer {
    resolver: ProjectResolver,
    modules: BTreeMap<ModuleId, Module>,
}

impl Slicer {
    /// The module, parsed the first time it is asked for.
    fn module(&mut self, id: &ModuleId) -> Result<&Module> {
        if !self.modules.contains_key(id) {
            let parsed = Module::read(id)?;
            self.modules.insert(id.clone(), parsed);
        }
        self.modules
            .get(id)
            .ok_or_else(|| Error::ModulePath(id.as_path().to_path_buf()))
    }

    /// The project module an import leads to; a dependency or a host module is not read.
    fn follow(&self, importer: &ModuleId, specifier: &str) -> Option<ModuleId> {
        // An import that leads nowhere is no failure here: it is hashed as written, and the module it
        // comes to name once there is one then counts as reached
        let Ok(Target::Project(id)) = self.resolver.resolve(importer, specifier) else {
            return None;
        };
        let is_read = id.query().is_none() && module::is_script(&id);
        is_read.then_some(id)
    }

    /// Reads every module the inputs reach and notes what each imports.
    fn reach(&mut self, inputs: &[ModuleId]) -> Result<BTreeSet<ModuleId>> {
        let mut reached = BTreeSet::new();
        let mut queue: VecDeque<ModuleId> = inputs.iter().cloned().collect();
        while let Some(id) = queue.pop_front() {
            if !reached.insert(id.clone()) {
                continue;
            }
            let specifiers = self.module(&id)?.specifiers.clone();
            for specifier in specifiers {
                queue.extend(self.follow(&id, &specifier));
            }
        }
        Ok(reached)
    }

    /// The text of every declaration the inputs' exports are made from, by module and position.
    fn values(&mut self, inputs: &[ModuleId]) -> Result<BTreeMap<(ModuleId, u32), String>> {
        let mut slices = BTreeMap::new();
        let mut seen = BTreeSet::new();
        let mut queue: VecDeque<Wanted> = inputs
            .iter()
            .map(|id| (id.clone(), Export::All, Depth::Loaded))
            .collect();
        while let Some(wanted) = queue.pop_front() {
            if !seen.insert(wanted.clone()) {
                continue;
            }
            let (id, export, depth) = wanted;
            let found = self.module(&id)?.slice(&export, depth);
            slices.extend(
                found
                    .slices
                    .into_iter()
                    .map(|(position, text)| ((id.clone(), position), text)),
            );
            for Use {
                specifier,
                export,
                depth,
            } in found.uses
            {
                let target = self.follow(&id, &specifier);
                queue.extend(target.map(|target| (target, export, depth)));
            }
        }
        Ok(slices)
    }
}

/// The fingerprint of `inputs`, files relative to the root or absolute.
pub(crate) fn fingerprint(config: &Config, inputs: &[PathBuf]) -> Result<u64> {
    let inputs = inputs
        .iter()
        .map(|input| ModuleId::from_path(&canonical(&config.root.join(input))?))
        .collect::<Result<Vec<_>>>()?;
    let mut slicer = Slicer {
        resolver: ProjectResolver::new(config),
        modules: BTreeMap::new(),
    };
    let reached = slicer.reach(&inputs)?;
    let values = slicer.values(&inputs)?;
    let mut hasher = DefaultHasher::new();
    for id in &reached {
        let module = slicer.module(id)?;
        (id, &module.imports).hash(&mut hasher);
    }
    // Positions order the slices but are not hashed, so a line added above a value changes nothing
    for ((id, _), text) in &values {
        (id, text).hash(&mut hasher);
    }
    Ok(hasher.finish())
}

#[cfg(test)]
mod tests;
