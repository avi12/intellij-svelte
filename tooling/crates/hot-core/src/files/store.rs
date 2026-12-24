//! The transform cache: reads a module, turns it into runnable code and remembers the result. A
//! module that needs the compiler is built in two steps, so nothing waits on the compiler here.

use std::collections::{BTreeSet, HashMap};

use crate::code::expand::Expander;
use crate::code::transform::function_format::{to_function_format, Reach};
use crate::code::transform::interop::is_commonjs;
use crate::code::transform::{transform, Language};
use crate::config::{Config, Defines, Finish, ModuleFormat, Profile};
use crate::error::{Error, Result};
use crate::files::barrel::prune;
use crate::files::digest::digest;
use crate::files::package::Packages;
use crate::files::resolve::{ProjectResolver, Target};
use crate::files::store::inputs::Inputs;
use crate::files::store::kind::Kind;
use crate::module_id::{ModuleId, Query};

mod inputs;
mod kind;

const EXTERNAL_PREFIX: &str = "external:";
const BYTE_ORDER_MARK: char = '\u{feff}';

/// A text whose replacements depend on more than the module itself, kept to tell when they differ.
struct Expansion {
    input: String,
    language: Language,
    output: String,
}

struct Entry {
    /// The hash of the source the code was built from: only telling a change needs the source,
    /// and a whole copy of every file is the largest thing a project would make the store hold.
    source: u64,
    code: String,
    imports: BTreeSet<ModuleId>,
    /// Each import as written, and what it was rewritten to.
    specifiers: Vec<(String, String)>,
    expansion: Option<Expansion>,
    /// Imports may resolve differently since files appeared or disappeared.
    is_stale: bool,
}

/// What rewriting a module's imports found.
#[derive(Default)]
struct Rewritten {
    imports: BTreeSet<ModuleId>,
    specifiers: Vec<(String, String)>,
}

/// A module ready to serve.
pub(crate) struct Module<'a> {
    pub(crate) code: &'a str,
    pub(crate) imports: &'a BTreeSet<ModuleId>,
}

/// A module that waits for the compiler.
pub(crate) struct Pending {
    pub(crate) id: ModuleId,
    kind: Kind,
    /// The hash of the source; the text itself goes to the compiler, so it is held once.
    source: u64,
    previous_code: Option<String>,
}

/// Where loading a module got to.
pub(crate) enum Load {
    /// It is in the cache; `is_new` when the code differs from what was served before.
    Ready { is_new: bool },
    /// `input` goes to the compiler, and its answer to [`ModuleStore::finish`].
    Compile { input: String, pending: Pending },
}

/// The cache and everything needed to fill it.
pub(crate) struct ModuleStore {
    resolver: ProjectResolver,
    expander: Expander,
    defines: Defines,
    profile: Profile,
    module_format: ModuleFormat,
    entries: HashMap<ModuleId, Entry>,
    failed: BTreeSet<ModuleId>,
    inputs: Inputs,
    packages: Packages,
    /// The barrels each module's imports were read through.
    barrels: Inputs,
    finish: Option<Finish>,
}

impl ModuleStore {
    pub(crate) fn new(config: &Config) -> Self {
        let resolver = ProjectResolver::new(config);
        let mut defines = config.defines.clone();
        defines.set_typescript(resolver.typescript());
        Self {
            resolver,
            expander: Expander::new(
                &config.root,
                &config.profile,
                &config.aliases,
                &config.defines,
            ),
            defines,
            profile: config.profile.clone(),
            module_format: config.module_format,
            entries: HashMap::new(),
            failed: BTreeSet::new(),
            inputs: Inputs::default(),
            packages: Packages::default(),
            barrels: Inputs::default(),
            finish: None,
        }
    }

    /// The store with every script it builds passed through `finish`, when there is one.
    pub(crate) fn finishing(mut self, finish: Option<Finish>) -> Self {
        self.finish = finish;
        self
    }

    pub(crate) const fn is_serving_dependencies(&self) -> bool {
        self.profile.is_serving_dependencies
    }

    /// The module as last built.
    pub(crate) fn module(&self, id: &ModuleId) -> Option<Module<'_>> {
        self.entries.get(id).map(|entry| Module {
            code: &entry.code,
            imports: &entry.imports,
        })
    }

    /// The bytes of text the cache holds for its modules.
    #[cfg(test)]
    pub(crate) fn held_bytes(&self) -> usize {
        self.entries
            .values()
            .map(|entry| {
                let expansion = entry.expansion.as_ref().map_or(0, |expansion| {
                    expansion.input.capacity() + expansion.output.capacity()
                });
                let specifiers: usize = entry
                    .specifiers
                    .iter()
                    .map(|(written, rewritten)| written.capacity() + rewritten.capacity())
                    .sum();
                entry.code.capacity() + expansion + specifiers
            })
            .sum()
    }

    /// Reads the module; it is transformed only when the source or the file layout changed. A
    /// module that fails is dropped from the cache, so any later edit counts as a change.
    pub(crate) fn load(&mut self, id: &ModuleId) -> Result<Load> {
        let loaded = self.start(id);
        if loaded.is_err() {
            self.fail(id);
        }
        loaded
    }

    /// Completes a module with what the compiler made of it; returns whether the code is new.
    pub(crate) fn finish(&mut self, pending: Pending, compiled: Result<String>) -> Result<bool> {
        let id = pending.id.clone();
        let finished = compiled.and_then(|compiled| self.build(pending, &compiled));
        if finished.is_err() {
            self.fail(&id);
        }
        finished
    }

    /// Records the files besides its own that the compiler made the module from.
    pub(crate) fn set_inputs(&mut self, id: &ModuleId, files: Vec<ModuleId>) {
        self.inputs.set(id, files);
    }

    /// Takes in a change of `path`: the modules made from it, if it now reads otherwise, are
    /// compiled again on their next load, and returned.
    pub(crate) fn outdate(&mut self, path: &ModuleId) -> Vec<ModuleId> {
        let mut outdated = self.inputs.changed(path);
        outdated.extend(self.barrels.changed(path));
        for id in &outdated {
            if let Some(entry) = self.entries.get_mut(id) {
                entry.is_stale = true;
            }
        }
        outdated
    }

    /// Has the module built again on its next load.
    pub(crate) fn mark_stale(&mut self, id: &ModuleId) {
        if let Some(entry) = self.entries.get_mut(id) {
            entry.is_stale = true;
        }
    }

    /// Whether the file differs from what was last built, or was never built successfully.
    pub(crate) fn has_changed(&self, id: &ModuleId) -> bool {
        let Some(entry) = self.entries.get(id) else {
            return true;
        };
        read(id).map_or(true, |source| digest(source.as_bytes()) != entry.source)
    }

    /// Takes in a change of the file layout or of settings: resolutions and the environment are
    /// read again, and every transform is redone on its next load. Returns what is different
    /// without its own file having changed: modules that failed, and those whose imports, globs or
    /// environment now read otherwise.
    pub(crate) fn refresh(&mut self, is_structural: bool) -> BTreeSet<ModuleId> {
        if !is_structural {
            return BTreeSet::new();
        }
        self.resolver.clear_cache();
        self.expander.refresh(&self.profile);
        let typescript = self.resolver.typescript();
        let is_typescript_new = self.defines.set_typescript(typescript);
        let mut different = self.failed.clone();
        for (id, entry) in &mut self.entries {
            entry.is_stale = true;
            let is_expanded_otherwise = entry.expansion.as_ref().is_some_and(|expansion| {
                let again = self
                    .expander
                    .expand(id, &expansion.input, expansion.language);
                !matches!(again, Ok(Some(output)) if output == expansion.output)
            });
            // One that no longer resolves was removed, which its importer's own edit answers
            let is_resolved_otherwise = entry.specifiers.iter().any(|(specifier, rewritten)| {
                let again = self.resolver.resolve(id, specifier);
                matches!(again, Ok(target) if rewrite_of(&target) != *rewritten)
            });
            let is_stripped_otherwise = is_typescript_new && id.is_typescript();
            let is_read_otherwise =
                is_expanded_otherwise || is_resolved_otherwise || is_stripped_otherwise;
            if is_read_otherwise {
                different.insert(id.clone());
            }
        }
        different
    }

    fn fail(&mut self, id: &ModuleId) {
        self.entries.remove(id);
        self.failed.insert(id.clone());
    }

    fn start(&mut self, id: &ModuleId) -> Result<Load> {
        let source = read(id).map_err(|error| Error::file(id.as_path(), error))?;
        let hash = digest(source.as_bytes());
        let is_current = self
            .entries
            .get(id)
            .is_some_and(|entry| !entry.is_stale && entry.source == hash);
        if is_current {
            self.failed.remove(id);
            return Ok(Load::Ready { is_new: false });
        }
        // The host bundles a dependency that is `CommonJS`, which is no module until it has, or
        // one of plain scripts, which loads as a few files instead of all of its own
        let is_bundled = self.profile.is_serving_dependencies
            && id.is_dependency()
            && !id.has_query()
            && (is_commonjs(id.as_path(), &source) || self.packages.is_bundled_ahead(id.as_path()));
        let kind = if is_bundled {
            Kind::Compiled
        } else {
            Kind::for_module(id, &self.profile.compiled_suffixes)
        };
        let pending = Pending {
            id: id.clone(),
            kind,
            source: hash,
            previous_code: self.entries.remove(id).map(|entry| entry.code),
        };
        let is_new = match kind {
            Kind::Compiled => {
                return Ok(Load::Compile {
                    input: source,
                    pending,
                });
            }
            Kind::Script(_) => self.build(pending, &source)?,
            Kind::Queried(query) => self.answer(pending, query, source)?,
        };
        Ok(Load::Ready { is_new })
    }

    /// Rewrites the imports of the module's JavaScript or TypeScript, `text` (what the compiler
    /// made of it, or else its source), and caches the result.
    fn build(&mut self, pending: Pending, text: &str) -> Result<bool> {
        let id = &pending.id;
        let language = pending.kind.served_language();
        let expanded = self.expander.expand(id, text, language)?;
        let mut found = Rewritten::default();
        let resolver = &self.resolver;
        let mut rewrite = |specifier: &str| {
            let target = resolver.resolve(id, specifier)?;
            let rewritten = rewrite_of(&target);
            if let Target::Project(target) = target {
                found.imports.insert(target);
            }
            let written = (specifier.to_owned(), rewritten.clone());
            found.specifiers.push(written);
            Ok(rewritten)
        };
        let input = expanded.as_deref().unwrap_or(text);
        let mut code = transform(id, input, language, &self.defines, Some(&mut rewrite))?;
        if self.profile.is_serving_dependencies {
            code = self.pruned(id, code, &mut found.imports);
        }
        let code = match self.finish {
            Some(finish) => finish(id, code),
            None => code,
        };
        let code = self.formatted(id, code)?;
        let expansion = expanded.map(|output| Expansion {
            input: text.to_owned(),
            language,
            output,
        });
        Ok(self.keep(pending, code, found, expansion))
    }

    /// The code with its imports of barrels made direct, and `imports` made to say the same.
    fn pruned(&mut self, id: &ModuleId, code: String, imports: &mut BTreeSet<ModuleId>) -> String {
        let Some(pruned) = prune(&code, &self.resolver, &self.packages) else {
            self.barrels.set(id, Vec::new());
            return code;
        };
        for barrel in &pruned.removed {
            // Unless something else, such as an `import()`, still names it
            let is_named = pruned.code.contains(&format!("\"{barrel}\""));
            if !is_named {
                imports.remove(barrel);
            }
        }
        imports.extend(pruned.added);
        self.barrels.set(id, pruned.read.into_iter().collect());
        pruned.code
    }

    /// The code in the shape the host asked for.
    fn formatted(&self, id: &ModuleId, code: String) -> Result<String> {
        match self.module_format {
            ModuleFormat::Esm => Ok(code),
            ModuleFormat::Function => {
                let reach = match self.finish {
                    Some(_) => Reach::Host,
                    None => Reach::Evaluator,
                };
                to_function_format(id, &code, reach)
            }
        }
    }

    /// The module of an import that asks about a file.
    fn answer(&mut self, pending: Pending, query: Query, source: String) -> Result<bool> {
        let value = match query {
            Query::Raw => source,
            // As a browser decodes it: a byte order mark is no part of the text
            Query::Text => match source.strip_prefix(BYTE_ORDER_MARK) {
                Some(text) => text.to_owned(),
                None => source,
            },
            Query::Url => ModuleId::from_path(pending.id.as_path())?
                .as_str()
                .to_owned(),
        };
        let code = format!("export default {};", serde_json::to_string(&value)?);
        let code = self.formatted(&pending.id, code)?;
        Ok(self.keep(pending, code, Rewritten::default(), None))
    }

    /// Caches a built module; returns whether its code is new.
    fn keep(
        &mut self,
        pending: Pending,
        code: String,
        found: Rewritten,
        expansion: Option<Expansion>,
    ) -> bool {
        let is_new = pending
            .previous_code
            .is_none_or(|previous| previous != code);
        self.failed.remove(&pending.id);
        let entry = Entry {
            source: pending.source,
            code,
            imports: found.imports,
            specifiers: found.specifiers,
            expansion,
            is_stale: false,
        };
        self.entries.insert(pending.id, entry);
        is_new
    }
}

/// The specifier a target is imported by.
fn rewrite_of(target: &Target) -> String {
    match target {
        Target::Project(module) => module.as_str().to_owned(),
        Target::Dependency(url) => format!("{EXTERNAL_PREFIX}{url}"),
        Target::Kept(specifier) => specifier.clone(),
    }
}

/// The text of a file; bytes that are none (an image) are replaced, as only its path is used.
fn read(id: &ModuleId) -> std::io::Result<String> {
    std::fs::read(id.as_path()).map(|bytes| String::from_utf8_lossy(&bytes).into_owned())
}

#[cfg(test)]
pub(crate) mod fixture;
#[cfg(test)]
mod tests;
