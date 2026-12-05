//! Dependencies, pre-bundled with Rolldown: one build holds every dependency a page imports, so
//! each has one instance in that page, and `CommonJS` ones become ES modules. Each page has builds
//! of its own, as another's would split the chunks otherwise. Chunks are named by their content, so
//! a later build keeps the URL of whatever did not change, and with it the running instance.

use std::collections::{BTreeSet, HashMap};
use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::Instant;

use hot_core::Define;
use rolldown::plugin::__inner::SharedPluginable;
use rolldown::{Bundler, BundlerOptions, InputItem, Platform, ResolveOptions, SourceMapType};
use tokio::runtime::Runtime;

use crate::error::{Error, Result};
use crate::urls::{slashed, DEPENDENCIES};

const CONDITIONS: [&str; 2] = ["development", "svelte"];
const ENVIRONMENT: &str = "process.env.NODE_ENV";
const DEVELOPMENT: &str = "\"development\"";

/// What one page imports.
#[derive(Default)]
struct Imports {
    inputs: BTreeSet<PathBuf>,
    urls: HashMap<PathBuf, String>,
}

/// What one build made.
struct Build {
    urls: HashMap<PathBuf, String>,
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
    /// `process.env.NODE_ENV`, then the project's `define`, as Vite's optimizer applies them.
    defines: Vec<Define>,
    runtime: Runtime,
    bundled: Mutex<Bundled>,
}

/// The name of a dependency's entry chunk, stable for its file.
fn entry_name(file: &Path) -> String {
    let mut hasher = DefaultHasher::new();
    file.hash(&mut hasher);
    let stem = file.file_stem().and_then(|stem| stem.to_str());
    let stem = stem.unwrap_or("dependency").replace('.', "_");
    format!("{stem}-{:x}", hasher.finish())
}

impl Dependencies {
    pub(crate) fn new(root: PathBuf, defines: &[Define]) -> Result<Self> {
        let runtime = Runtime::new().map_err(|source| Error::Start {
            what: "the bundler".to_owned(),
            source,
        })?;
        let environment = (ENVIRONMENT.to_owned(), DEVELOPMENT.to_owned());
        Ok(Self {
            root,
            defines: std::iter::once(environment)
                .chain(defines.iter().cloned())
                .collect(),
            runtime,
            bundled: Mutex::default(),
        })
    }

    /// Bundles what of `files` the page does not have yet.
    pub(crate) fn ensure(&self, page: usize, files: &BTreeSet<PathBuf>) -> Result<()> {
        let mut bundled = self.bundled.lock().unwrap_or_else(PoisonError::into_inner);
        let Bundled { pages, chunks } = &mut *bundled;
        let imports = pages.entry(page).or_default();
        if files.iter().all(|file| imports.urls.contains_key(file)) {
            return Ok(());
        }
        let mut inputs = imports.inputs.clone();
        inputs.extend(files.iter().cloned());
        let started = Instant::now();
        let built = self.build(&inputs)?;
        let is_later = !imports.urls.is_empty();
        for (file, url) in built.urls {
            // What the page already imports stays at its URL
            imports.urls.entry(file).or_insert(url);
        }
        chunks.extend(built.chunks);
        imports.inputs = inputs;
        eprintln!(
            "web-hot: bundled {} dependencies in {} ms",
            imports.inputs.len(),
            started.elapsed().as_millis()
        );
        if is_later {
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
        let mut built = Build {
            urls: HashMap::new(),
            chunks: HashMap::new(),
        };
        for asset in output.assets {
            let filename = asset.filename().to_owned();
            let code = String::from_utf8_lossy(asset.content_as_bytes());
            let entry = named.iter().find(|(name, _)| {
                filename
                    .strip_prefix(name.as_str())
                    .is_some_and(|rest| rest.starts_with('-'))
            });
            if let Some((_, file)) = entry {
                built
                    .urls
                    .insert((*file).clone(), format!("{DEPENDENCIES}{filename}"));
            }
            built.chunks.insert(filename, code.into());
        }
        Ok(built)
    }

    /// The URL the page imports a bundled dependency by.
    pub(crate) fn url(&self, page: usize, file: &Path) -> Result<String> {
        let bundled = self.bundled.lock().unwrap_or_else(PoisonError::into_inner);
        bundled
            .pages
            .get(&page)
            .and_then(|imports| imports.urls.get(file))
            .cloned()
            .ok_or_else(|| Error::Bundle(format!("no chunk for {}", file.display())))
    }

    pub(crate) fn chunk(&self, filename: &str) -> Option<Arc<str>> {
        let bundled = self.bundled.lock().unwrap_or_else(PoisonError::into_inner);
        bundled.chunks.get(filename).cloned()
    }
}
