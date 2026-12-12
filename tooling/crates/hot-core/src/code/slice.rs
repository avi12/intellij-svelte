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

use crate::code::slice::module::{Depth, Export, Module, Sliced, Use};
use crate::config::{canonical, Config};
use crate::error::{Error, Result};
use crate::files::resolve::{ProjectResolver, Target};
use crate::module_id::ModuleId;

mod module;
mod references;

/// What is still to be read: a module's export, and how much of it.
type Wanted = (ModuleId, Export, Depth);

/// What a project's fingerprint keeps for the next one, per module: the hash of the text it was
/// read from, so only the files whose text differs are parsed again, the digest of its imports,
/// where each of its imports led, so the disk is not searched again while no file appeared or went,
/// and what each export it was asked for is made from, as hashes. Never the text or the syntax of
/// the module: a fingerprint keeps just the modules it reached, and a few words each.
#[derive(Debug, Default)]
pub struct FingerprintCache {
    parsed: HashMap<ModuleId, Parsed>,
}

/// A file's time of writing and size.
type Stamp = (SystemTime, u64);

/// How many modules a fingerprint keeps parsed while it runs. An edit parses a handful, and the one
/// export asked of each reads them again at once; the first fingerprint parses every module, and
/// keeping them all held more than the cache does afterwards.
const KEPT_PARSED: usize = 16;

/// How long a file must have stood for its stamp to be trusted as its content.
const SETTLED: Duration = Duration::from_secs(2);

/// What an export of one module is made from, as the fingerprint takes it.
#[derive(Debug)]
struct Condensed {
    /// The hash of each declaration's text, by its position in the module.
    slices: Box<[(u32, u64)]>,
    uses: Box<[Use]>,
}

#[derive(Debug)]
struct Parsed {
    /// The size and time of writing of the file when it was read, kept only when it was written
    /// long enough before for a later write to differ in time (a coarse clock may not tell).
    stamp: Option<Stamp>,
    hash: u64,
    /// The hash of the import statements as written.
    imports: u64,
    specifiers: Arc<[String]>,
    /// Where each import specifier of the module led.
    followed: HashMap<String, Option<ModuleId>>,
    /// What each export asked for so far is made from; a pure function of the text, so it lives as
    /// long as the hash does.
    asked: HashMap<(Export, Depth), Arc<Condensed>>,
}

impl Parsed {
    fn new(stamp: Option<Stamp>, hash: u64, module: &Module) -> Self {
        Self {
            stamp,
            hash,
            imports: hash_of(&module.imports),
            specifiers: module.specifiers.as_slice().into(),
            followed: HashMap::new(),
            asked: HashMap::new(),
        }
    }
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

    /// How many exports are remembered over all modules.
    #[cfg(test)]
    fn asked(&self) -> usize {
        self.parsed.values().map(|parsed| parsed.asked.len()).sum()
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

fn hash_of(text: &(impl Hash + ?Sized)) -> u64 {
    let mut hasher = DefaultHasher::new();
    text.hash(&mut hasher);
    hasher.finish()
}

struct Slicer<'cache> {
    resolver: ProjectResolver,
    /// The modules this fingerprint reached, which stay in the cache when it ends.
    reached: BTreeSet<ModuleId>,
    /// The modules read for this fingerprint alone: dropped with it, as nothing needs their text
    /// again until an export of one is asked for that no earlier fingerprint asked for.
    read: HashMap<ModuleId, Module>,
    cache: &'cache mut FingerprintCache,
}

impl Slicer<'_> {
    /// Brings the module's entry up to date, once per fingerprint: the one kept when the file is as
    /// it was, else read and parsed.
    fn touch(&mut self, id: &ModuleId) -> Result<&Parsed> {
        if self.reached.insert(id.clone()) {
            let stamp = settled_stamp(id);
            self.refresh(id, stamp)?;
        }
        self.entry(id)
    }

    fn entry(&self, id: &ModuleId) -> Result<&Parsed> {
        (self.cache.parsed.get(id)).ok_or_else(|| Error::ModulePath(id.as_path().to_path_buf()))
    }

    fn refresh(&mut self, id: &ModuleId, stamp: Option<Stamp>) -> Result<()> {
        let held = self.cache.parsed.get_mut(id);
        if held.is_some_and(|held| stamp.is_some() && held.stamp == stamp) {
            return Ok(());
        }
        let source = Module::source(id)?;
        let hash = hash_of(source.as_str());
        if let Some(held) = self
            .cache
            .parsed
            .get_mut(id)
            .filter(|held| held.hash == hash)
        {
            held.stamp = stamp;
            return Ok(());
        }
        let module = Module::parse(id, &source)?;
        self.cache
            .parsed
            .insert(id.clone(), Parsed::new(stamp, hash, &module));
        let is_room = self.read.len() < KEPT_PARSED;
        if is_room {
            self.read.insert(id.clone(), module);
        }
        Ok(())
    }

    /// What `export` of the module is made from: asked of the module once, until its text differs.
    fn slice(&mut self, id: &ModuleId, export: &Export, depth: Depth) -> Result<Arc<Condensed>> {
        let key = (export.clone(), depth);
        if let Some(known) = self.touch(id)?.asked.get(&key) {
            return Ok(Arc::clone(known));
        }
        let sliced = match self.read.get(id) {
            Some(module) => module.slice(export, depth),
            None => self.slice_unread(id, export, depth)?,
        };
        let condensed = Arc::new(Condensed {
            slices: (sliced.slices.iter())
                .map(|(position, text)| (*position, hash_of(text.as_str())))
                .collect(),
            uses: sliced.uses.into(),
        });
        if let Some(parsed) = self.cache.parsed.get_mut(id) {
            parsed.asked.insert(key, Arc::clone(&condensed));
        }
        Ok(condensed)
    }

    /// Slices a module that was not kept parsed, reading it again.
    fn slice_unread(&mut self, id: &ModuleId, export: &Export, depth: Depth) -> Result<Sliced> {
        let source = Module::source(id)?;
        let module = Module::parse(id, &source)?;
        let hash = hash_of(source.as_str());
        let is_changed = self.entry(id)?.hash != hash;
        if is_changed {
            let stamp = settled_stamp(id);
            let renewed = Parsed::new(stamp, hash, &module);
            self.cache.parsed.insert(id.clone(), renewed);
        }
        Ok(module.slice(export, depth))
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
    fn reach(&mut self, inputs: &[ModuleId]) -> Result<()> {
        let mut seen = BTreeSet::new();
        let mut queue: VecDeque<ModuleId> = inputs.iter().cloned().collect();
        while let Some(id) = queue.pop_front() {
            if !seen.insert(id.clone()) {
                continue;
            }
            let specifiers = Arc::clone(&self.touch(&id)?.specifiers);
            for specifier in specifiers.iter() {
                queue.extend(self.follow(&id, specifier));
            }
        }
        Ok(())
    }

    /// The hash of every declaration the inputs' exports are made from, by module and position.
    fn values(&mut self, inputs: &[ModuleId]) -> Result<BTreeMap<(ModuleId, u32), u64>> {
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
            let found = self.slice(&id, &export, depth)?;
            slices.extend(
                found
                    .slices
                    .iter()
                    .map(|(position, hash)| ((id.clone(), *position), *hash)),
            );
            for Use {
                specifier,
                export,
                depth,
            } in found.uses.iter().cloned()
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
        reached: BTreeSet::new(),
        read: HashMap::new(),
        cache,
    };
    slicer.reach(&inputs)?;
    let values = slicer.values(&inputs)?;
    let mut hasher = DefaultHasher::new();
    for id in &slicer.reached {
        (id, slicer.entry(id)?.imports).hash(&mut hasher);
    }
    // Positions order the slices but are not hashed, so a line added above a value changes nothing
    for ((id, _), text) in &values {
        (id, text).hash(&mut hasher);
    }
    // Only what this fingerprint reached stays, so removed and unreachable files leave the cache
    let Slicer { reached, cache, .. } = slicer;
    cache.parsed.retain(|id, _| reached.contains(id));
    Ok(hasher.finish())
}

#[cfg(test)]
mod bounded_tests;
#[cfg(test)]
mod tests;
