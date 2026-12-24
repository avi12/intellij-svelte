//! Dependencies that are `CommonJS` or nothing but scripts, bundled with Rolldown: one build holds
//! every one a page imports, so each has one instance in that page, and each becomes an ES module
//! of a few files. Each page has builds of its own, as another's would split the chunks otherwise.
//! Chunks are named by their content, so a later build keeps the URL of whatever did not change,
//! and with it the running instance. Packages with sources to compile are served as the project's
//! own files are, as are the scripts of one first imported after the page's build.

use std::collections::{BTreeSet, HashMap, HashSet};
use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Instant, SystemTime};

use hot_core::{Define, Packages};
use rolldown::plugin::__inner::SharedPluginable;
use rolldown::{
    Bundler, BundlerOptions, ExperimentalOptions, InputItem, Platform, ResolveOptions,
    SourceMapType,
};
use rolldown_common::{Output, OutputChunk};
use tokio::runtime::Runtime;

use crate::bundle::entries::public_entries;
use crate::error::{Error, Result};
use crate::urls::{slashed, DEPENDENCIES};

const CONDITIONS: [&str; 2] = ["development", "svelte"];

/// What the page imports one dependency by.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Entry {
    pub(crate) url: String,
    /// The files the chunks behind the URL were made from.
    pub(crate) files: Vec<PathBuf>,
    pub(crate) has_default: bool,
}

/// What one page imports.
#[derive(Default)]
struct Imports {
    entries: HashMap<PathBuf, Entry>,
    /// When each file of the last build was written, and how long it was.
    read: HashMap<PathBuf, Stamp>,
}

impl Imports {
    /// Whether a file of the last build holds something else now.
    fn is_stale(&self) -> bool {
        self.read
            .iter()
            .any(|(file, seen)| stamp(file) != Some(*seen))
    }
}

/// One piece of a build, and the pieces it imports.
struct Chunk {
    code: Arc<str>,
    imports: Vec<String>,
    /// The build that made it, counted from 1.
    build: u64,
}

/// What one build made.
struct Build {
    entries: HashMap<PathBuf, Entry>,
    chunks: HashMap<String, Chunk>,
}

#[derive(Default)]
struct Bundled {
    pages: HashMap<usize, Imports>,
    /// What the pages import, and what the last build before made: a page may still import that.
    chunks: HashMap<String, Chunk>,
    /// How many builds ran.
    builds: u64,
}

/// Drops the chunks no entry reaches, except those of the last two builds.
fn prune(chunks: &mut HashMap<String, Chunk>, entries: &[&str], builds: u64) {
    let mut live = HashSet::new();
    let mut queue: Vec<&str> = entries.to_vec();
    while let Some(name) = queue.pop() {
        let Some(chunk) = chunks.get(name) else {
            continue;
        };
        if live.insert(name.to_owned()) {
            queue.extend(chunk.imports.iter().map(String::as_str));
        }
    }
    let recent = builds.saturating_sub(1);
    chunks.retain(|name, chunk| chunk.build >= recent || live.contains(name));
}

/// The dependencies of the served pages.
pub(crate) struct Dependencies {
    root: PathBuf,
    /// `process.env.NODE_ENV` and the project's `define`, as Vite's optimizer applies them.
    defines: Vec<Define>,
    bundled: Mutex<Bundled>,
    packages: Packages,
}

type Stamp = (u64, SystemTime);

fn stamp(file: &Path) -> Option<Stamp> {
    let found = file.metadata().ok()?;
    Some((found.len(), found.modified().ok()?))
}

/// The name of a dependency's entry chunk, stable for its file.
fn entry_name(file: &Path) -> String {
    let mut hasher = DefaultHasher::new();
    file.hash(&mut hasher);
    let stem = file.file_stem().and_then(|stem| stem.to_str());
    let stem = stem.unwrap_or("dependency").replace('.', "_");
    format!("{stem}-{:x}", hasher.finish())
}

/// The files of a chunk and of every chunk it imports.
fn files_of(entry: &OutputChunk, chunks: &HashMap<&str, &OutputChunk>) -> Vec<PathBuf> {
    let mut seen = HashSet::new();
    let mut queue = vec![entry];
    let mut files = BTreeSet::new();
    while let Some(chunk) = queue.pop() {
        if !seen.insert(chunk.filename.as_str()) {
            continue;
        }
        // Without the attributes of the import, which are part of the id
        let modules = chunk.module_ids.iter().map(|id| PathBuf::from(id.raw_id()));
        // The bundler's own runtime is no file
        files.extend(modules.filter(|file| file.is_file()));
        let imported = chunk
            .imports
            .iter()
            .filter_map(|name| chunks.get(name.as_str()));
        queue.extend(imported);
    }
    files.into_iter().collect()
}

impl Dependencies {
    pub(crate) fn new(root: PathBuf, defines: &[Define]) -> Self {
        Self {
            root,
            defines: defines.to_vec(),
            bundled: Mutex::default(),
            packages: Packages::default(),
        }
    }

    fn bundled(&self) -> MutexGuard<'_, Bundled> {
        self.bundled.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Whether a file is a script of a package that may be bundled ahead.
    pub(crate) fn is_bundled_ahead(&self, file: &Path) -> bool {
        self.packages.is_bundled_ahead(file)
    }

    /// Whether the page has a bundle of the file.
    pub(crate) fn has(&self, page: usize, file: &Path) -> bool {
        let bundled = self.bundled();
        let imports = bundled.pages.get(&page);
        imports.is_some_and(|imports| imports.entries.contains_key(file))
    }

    /// The page's first build: what it imports, and the other entries of the ES module packages
    /// among that. Should the whole not build, the `CommonJS` files alone do, and every ES module
    /// is served as it is.
    pub(crate) fn prepare(
        &self,
        page: usize,
        files: &BTreeSet<PathBuf>,
        is_commonjs: impl Fn(&Path) -> bool,
    ) -> Result<()> {
        let mut wanted = files.clone();
        for file in files.iter().filter(|file| !is_commonjs(file)) {
            let package = self.packages.package_of(file);
            wanted.extend(package.iter().flat_map(public_entries));
        }
        let Err(error) = self.ensure(page, &wanted) else {
            return Ok(());
        };
        eprintln!("web-hot: the dependencies are served file by file: {error}");
        let commonjs = files.iter().filter(|file| is_commonjs(file)).cloned();
        self.ensure(page, &commonjs.collect())
    }

    /// Bundles what of `files` the page does not have yet, and all of them again once a file they
    /// were made from changed.
    pub(crate) fn ensure(&self, page: usize, files: &BTreeSet<PathBuf>) -> Result<()> {
        if files.is_empty() {
            return Ok(());
        }
        let mut bundled = self.bundled();
        let Bundled {
            pages,
            chunks,
            builds,
        } = &mut *bundled;
        let imports = pages.entry(page).or_default();
        let is_stale = imports.is_stale();
        let is_current = !is_stale && files.iter().all(|file| imports.entries.contains_key(file));
        if is_current {
            return Ok(());
        }
        let inputs: BTreeSet<PathBuf> = imports
            .entries
            .keys()
            .chain(files)
            .filter(|file| file.is_file())
            .cloned()
            .collect();
        let started = Instant::now();
        let mut built = self.build(&inputs)?;
        *builds += 1;
        for chunk in built.chunks.values_mut() {
            chunk.build = *builds;
        }
        let is_added = !is_stale && !imports.entries.is_empty();
        for (file, entry) in built.entries {
            // Unless its files changed, what the page already imports stays at its URL
            if is_stale {
                imports.entries.insert(file, entry);
            } else {
                imports.entries.entry(file).or_insert(entry);
            }
        }
        imports.read = imports
            .entries
            .values()
            .flat_map(|entry| &entry.files)
            .filter_map(|file| Some((file.clone(), stamp(file)?)))
            .collect();
        chunks.extend(built.chunks);
        let entries: Vec<&str> = pages
            .values()
            .flat_map(|imports| imports.entries.values())
            .filter_map(|entry| entry.url.strip_prefix(DEPENDENCIES))
            .collect();
        prune(chunks, &entries, *builds);
        eprintln!(
            "web-hot: bundled {} dependencies in {} ms",
            inputs.len(),
            started.elapsed().as_millis()
        );
        if is_added {
            eprintln!(
                "web-hot: a dependency was added; should an open page misbehave, it is pending \
                 until you reload that page"
            );
        }
        Ok(())
    }

    fn build(&self, inputs: &BTreeSet<PathBuf>) -> Result<Build> {
        let named: Vec<(String, &PathBuf)> =
            inputs.iter().map(|file| (entry_name(file), file)).collect();
        let options = BundlerOptions {
            input: Some(
                named
                    .iter()
                    .map(|(name, file)| InputItem {
                        name: Some(name.clone()),
                        import: slashed(file),
                    })
                    .collect(),
            ),
            cwd: Some(self.root.clone()),
            platform: Some(Platform::Browser),
            resolve: Some(ResolveOptions {
                condition_names: Some(CONDITIONS.map(str::to_owned).to_vec()),
                ..ResolveOptions::default()
            }),
            define: Some(self.defines.iter().cloned().collect()),
            entry_filenames: Some("[name]-[hash].js".to_owned().into()),
            chunk_filenames: Some("chunk-[hash].js".to_owned().into()),
            sourcemap: Some(SourceMapType::Inline),
            // A file imported with a `type` is what that says, whatever its extension
            experimental: Some(ExperimentalOptions {
                import_attributes: Some(true),
                ..ExperimentalOptions::default()
            }),
            ..BundlerOptions::default()
        };
        // A runtime of its own per build: bundling is rare, and an idle one held a thread per core
        let runtime = Runtime::new().map_err(|source| Error::Start {
            what: "the bundler".to_owned(),
            source,
        })?;
        let output = runtime.block_on(async {
            let plugins: Vec<SharedPluginable> = Vec::new();
            let mut bundler = Bundler::with_plugins(options, plugins)
                .map_err(|errors| Error::Bundle(format!("{errors:?}")))?;
            bundler
                .generate()
                .await
                .map_err(|errors| Error::Bundle(format!("{errors:?}")))
        })?;
        let chunks: HashMap<&str, &OutputChunk> = output
            .assets
            .iter()
            .filter_map(|asset| match asset {
                Output::Chunk(chunk) => Some((chunk.filename.as_str(), chunk.as_ref())),
                Output::Asset(_) => None,
            })
            .collect();
        let mut built = Build {
            entries: HashMap::new(),
            chunks: HashMap::new(),
        };
        for (filename, chunk) in &chunks {
            let entry = named.iter().find(|(name, _)| {
                filename
                    .strip_prefix(name.as_str())
                    .is_some_and(|rest| rest.starts_with('-'))
            });
            if let Some((_, file)) = entry {
                let url = format!("{DEPENDENCIES}{filename}");
                let entry = Entry {
                    url,
                    files: files_of(chunk, &chunks),
                    has_default: chunk.exports.iter().any(|name| name == "default"),
                };
                built.entries.insert((*file).clone(), entry);
            }
            let chunk = Chunk {
                code: Arc::from(chunk.code.as_str()),
                imports: chunk.imports.iter().map(ToString::to_string).collect(),
                build: 0,
            };
            built.chunks.insert((*filename).to_owned(), chunk);
        }
        Ok(built)
    }

    /// What the page imports a dependency by, bundled first when that is out of date.
    pub(crate) fn entry(&self, page: usize, file: &Path) -> Result<Entry> {
        self.ensure(page, &BTreeSet::from([file.to_path_buf()]))?;
        self.bundled()
            .pages
            .get(&page)
            .and_then(|imports| imports.entries.get(file))
            .cloned()
            .ok_or_else(|| Error::Bundle(format!("no chunk for {}", file.display())))
    }

    pub(crate) fn chunk(&self, filename: &str) -> Option<Arc<str>> {
        let bundled = self.bundled();
        bundled
            .chunks
            .get(filename)
            .map(|chunk| Arc::clone(&chunk.code))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn chunk(imports: &[&str], build: u64) -> Chunk {
        Chunk {
            code: Arc::from(""),
            imports: imports.iter().map(ToString::to_string).collect(),
            build,
        }
    }

    #[test]
    fn chunks_of_replaced_builds_are_dropped_but_the_last_two_builds_and_what_entries_reach_stay() {
        let mut chunks = HashMap::from([
            ("old".to_owned(), chunk(&[], 0)),
            ("kept-entry".to_owned(), chunk(&["kept-shared"], 0)),
            ("kept-shared".to_owned(), chunk(&[], 0)),
            ("previous".to_owned(), chunk(&[], 1)),
            ("latest".to_owned(), chunk(&[], 2)),
        ]);
        prune(&mut chunks, &["kept-entry"], 2);
        let mut names: Vec<&str> = chunks.keys().map(String::as_str).collect();
        names.sort_unstable();
        assert_eq!(names, ["kept-entry", "kept-shared", "latest", "previous"]);
    }
}
