//! `CommonJS` dependencies, bundled with Rolldown: one build holds every one a page imports, so each
//! has one instance in that page, and each becomes an ES module. Each page has builds of its own,
//! as another's would split the chunks otherwise. Chunks are named by their content, so a later
//! build keeps the URL of whatever did not change, and with it the running instance. ES modules of
//! installed packages are served as the project's own are.

use std::collections::{BTreeSet, HashMap, HashSet};
use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Instant;

use hot_core::Define;
use rolldown::plugin::__inner::SharedPluginable;
use rolldown::{Bundler, BundlerOptions, InputItem, Platform, ResolveOptions, SourceMapType};
use rolldown_common::{Output, OutputChunk};
use tokio::runtime::Runtime;

use crate::error::{Error, Result};
use crate::urls::{slashed, DEPENDENCIES};

const CONDITIONS: [&str; 2] = ["development", "svelte"];

/// What the page imports one dependency by.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Entry {
    pub(crate) url: String,
    /// The files the chunks behind the URL were made from.
    pub(crate) files: Vec<PathBuf>,
}

/// What one page imports.
#[derive(Default)]
struct Imports {
    entries: HashMap<PathBuf, Entry>,
    /// What each file of the last build held.
    read: HashMap<PathBuf, u64>,
}

impl Imports {
    /// Whether a file of the last build holds something else now.
    fn is_stale(&self) -> bool {
        self.read
            .iter()
            .any(|(file, seen)| digest(file) != Some(*seen))
    }
}

/// What one build made.
struct Build {
    entries: HashMap<PathBuf, Entry>,
    chunks: HashMap<String, Arc<str>>,
}

#[derive(Default)]
struct Bundled {
    pages: HashMap<usize, Imports>,
    /// Every chunk of every build: a page may still import an earlier one.
    chunks: HashMap<String, Arc<str>>,
}

/// The dependencies of the served pages.
pub(crate) struct Dependencies {
    root: PathBuf,
    /// `process.env.NODE_ENV` and the project's `define`, as Vite's optimizer applies them.
    defines: Vec<Define>,
    runtime: Runtime,
    bundled: Mutex<Bundled>,
}

fn digest(file: &Path) -> Option<u64> {
    let contents = std::fs::read(file).ok()?;
    let mut hasher = DefaultHasher::new();
    contents.hash(&mut hasher);
    Some(hasher.finish())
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
        let modules = chunk.module_ids.iter().map(|id| PathBuf::from(id.as_str()));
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
    pub(crate) fn new(root: PathBuf, defines: &[Define]) -> Result<Self> {
        let runtime = Runtime::new().map_err(|source| Error::Start {
            what: "the bundler".to_owned(),
            source,
        })?;
        Ok(Self {
            root,
            defines: defines.to_vec(),
            runtime,
            bundled: Mutex::default(),
        })
    }

    fn bundled(&self) -> MutexGuard<'_, Bundled> {
        self.bundled.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Bundles what of `files` the page does not have yet, and all of them again once a file they
    /// were made from changed.
    pub(crate) fn ensure(&self, page: usize, files: &BTreeSet<PathBuf>) -> Result<()> {
        let mut bundled = self.bundled();
        let Bundled { pages, chunks } = &mut *bundled;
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
        let built = self.build(&inputs)?;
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
            .filter_map(|file| Some((file.clone(), digest(file)?)))
            .collect();
        chunks.extend(built.chunks);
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
            ..BundlerOptions::default()
        };
        let output = self.runtime.block_on(async {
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
                let files = files_of(chunk, &chunks);
                built.entries.insert((*file).clone(), Entry { url, files });
            }
            let code = Arc::from(chunk.code.as_str());
            built.chunks.insert((*filename).to_owned(), code);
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
        self.bundled().chunks.get(filename).cloned()
    }
}
