//! A fingerprint of what a project's build descriptor can depend on: which modules the inputs
//! reach and what each of them imports, and the declarations the inputs' exported values are
//! made from, followed across modules. A function's body is left out unless the function runs while
//! the module loads, so editing what a handler does leaves the fingerprint as it was.

use std::collections::hash_map::DefaultHasher;
use std::collections::{BTreeMap, BTreeSet, HashMap, VecDeque};
use std::hash::{Hash, Hasher};
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Duration, SystemTime};

use crate::code::slice::module::{Depth, Export, Module, Use};
use crate::config::{canonical, Config};
use crate::error::{Error, Result};
use crate::files::resolve::{ProjectResolver, Target};
use crate::module_id::ModuleId;

mod module;
mod references;

/// What is still to be read: a module's export, and how much of it.
type Wanted = (ModuleId, Export, Depth);

/// What a project's fingerprint keeps for the next one: each module parsed with the hash of the
/// text it was parsed from, so only the files whose text differs are parsed again, and where each
/// of its imports led, so the disk is not searched again while no file appeared or went. A
/// fingerprint keeps just the modules it reached, so the cache never holds more than those.
#[derive(Debug, Default)]
pub struct FingerprintCache {
    parsed: HashMap<ModuleId, Parsed>,
}

/// A file's time of writing and size.
type Stamp = (SystemTime, u64);

/// How long a file must have stood for its stamp to be trusted as its content.
const SETTLED: Duration = Duration::from_secs(2);

#[derive(Debug)]
struct Parsed {
    /// The size and time of writing of the file when it was read, kept only when it was written
    /// long enough before for a later write to differ in time (a coarse clock may not tell).
    stamp: Option<Stamp>,
    hash: u64,
    module: Arc<Module>,
    /// Where each import specifier of the module led.
    followed: HashMap<String, Option<ModuleId>>,
}

impl FingerprintCache {
    /// How many modules are held.
    #[must_use]
    pub fn len(&self) -> usize {
        self.parsed.len()
    }

    /// Whether no module is held.
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.parsed.is_empty()
    }

    /// Drops where imports led. Called when a file appeared, went or moved, or a file that
    /// resolution reads (`package.json`, `tsconfig.json`) changed: an import may lead elsewhere now.
    pub fn forget_resolutions(&mut self) {
        for parsed in self.parsed.values_mut() {
            parsed.followed.clear();
        }
    }
}

/// The stamp of a file, when it has stood long enough to be trusted.
fn settled_stamp(id: &ModuleId) -> Option<Stamp> {
    let meta = std::fs::metadata(id.as_path()).ok()?;
    let written = meta.modified().ok()?;
    let is_settled = written.elapsed().is_ok_and(|age| age >= SETTLED);
    is_settled.then_some((written, meta.len()))
}

fn hash_of(text: &str) -> u64 {
    let mut hasher = DefaultHasher::new();
    text.hash(&mut hasher);
    hasher.finish()
}

struct Slicer<'cache> {
    resolver: ProjectResolver,
    modules: BTreeMap<ModuleId, Arc<Module>>,
    cache: &'cache mut FingerprintCache,
}

impl Slicer<'_> {
    /// The module, parsed the first time it is asked for, and not again while its text is as it was.
    fn module(&mut self, id: &ModuleId) -> Result<&Module> {
        if !self.modules.contains_key(id) {
            let stamp = settled_stamp(id);
            let module = self.parsed(id, stamp)?;
            self.modules.insert(id.clone(), module);
        }
        self.modules
            .get(id)
            .map(AsRef::as_ref)
            .ok_or_else(|| Error::ModulePath(id.as_path().to_path_buf()))
    }

    /// The parsed module: the one kept when the file is as it was, else read and parsed.
    fn parsed(&mut self, id: &ModuleId, stamp: Option<Stamp>) -> Result<Arc<Module>> {
        let held = self.cache.parsed.get_mut(id);
        if let Some(held) = held.filter(|held| stamp.is_some() && held.stamp == stamp) {
            return Ok(Arc::clone(&held.module));
        }
        let source = Module::source(id)?;
        let hash = hash_of(&source);
        if let Some(held) = self
            .cache
            .parsed
            .get_mut(id)
            .filter(|held| held.hash == hash)
        {
            held.stamp = stamp;
            return Ok(Arc::clone(&held.module));
        }
        let module = Arc::new(Module::parse(id, &source)?);
        let followed = HashMap::new();
        let kept = Parsed {
            stamp,
            hash,
            module: Arc::clone(&module),
            followed,
        };
        self.cache.parsed.insert(id.clone(), kept);
        Ok(module)
    }

    /// The project module an import leads to; a dependency or a host module is not read.
    fn follow(&mut self, importer: &ModuleId, specifier: &str) -> Option<ModuleId> {
        let known = self
            .cache
            .parsed
            .get(importer)
            .and_then(|parsed| parsed.followed.get(specifier));
        if let Some(target) = known {
            return target.clone();
        }
        // An import that leads nowhere is no failure here: it is hashed as written, and the module it
        // comes to name once there is one then counts as reached
        let target = match self.resolver.resolve(importer, specifier) {
            Ok(Target::Project(id)) if id.query().is_none() && module::is_script(&id) => Some(id),
            _ => None,
        };
        if let Some(parsed) = self.cache.parsed.get_mut(importer) {
            parsed.followed.insert(specifier.to_owned(), target.clone());
        }
        target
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
pub(crate) fn fingerprint(
    cache: &mut FingerprintCache,
    config: &Config,
    inputs: &[PathBuf],
) -> Result<u64> {
    let inputs = inputs
        .iter()
        .map(|input| ModuleId::from_path(&canonical(&config.root.join(input))?))
        .collect::<Result<Vec<_>>>()?;
    let mut slicer = Slicer {
        resolver: ProjectResolver::new(config),
        modules: BTreeMap::new(),
        cache,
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
    // Only what this fingerprint reached stays, so removed and unreachable files leave the cache
    let Slicer { modules, cache, .. } = slicer;
    cache.parsed.retain(|id, _| modules.contains_key(id));
    Ok(hasher.finish())
}

#[cfg(test)]
mod tests;
