//! The served project: its pages, and how a module becomes what a browser runs.

use std::collections::{BTreeSet, HashMap, HashSet, VecDeque};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{SystemTime, UNIX_EPOCH};

use hot_core::{bind_commonjs, bind_live, canonical, rewrite_imports, Config, ModuleId, Profile};
use serde::Serialize;

use crate::app::files::Files;
use crate::app::imports::Imports;
use crate::args::Args;
use crate::bundle::compiler::Compiler;
use crate::bundle::deps::Dependencies;
use crate::error::{Error, Result};
use crate::remount::remounting;
use crate::serve::assets;
use crate::serve::assets::css_module::{is_css_module, CSS_MODULE_PATH};
use crate::serve::page::{Compile, Page};
use crate::urls::{split, typed, DEPENDENCIES};
use crate::wire::ToPage;

mod files;
mod imports;

const CONDITIONS: [&str; 6] = [
    "development",
    "browser",
    "svelte",
    "module",
    "import",
    "default",
];
const MAIN_FIELDS: [&str; 4] = ["svelte", "browser", "module", "main"];
const ALIAS_FIELDS: [&str; 1] = ["browser"];
const COMPILED_SUFFIXES: [&str; 2] = [".svelte.ts", ".svelte.js"];
const ENV_PREFIX: &str = "VITE_";
const MODE: &str = "development";
const DEPENDENCY_FOLDER: &str = "/node_modules/";
/// Where the server answers with [`browser/mounts.js`].
pub(crate) const MOUNTS_PATH: &str = "/@web-hot/mounts.js";
/// Where the server answers with [`browser/components.js`], which the compiled components import.
pub(crate) const COMPONENTS_PATH: &str = "/@web-hot/components.js";
fn profile(compiled: &[String]) -> Profile {
    let owned =
        |values: &[&str]| -> Vec<String> { values.iter().map(ToString::to_string).collect() };
    let mut compiled_suffixes = owned(&COMPILED_SUFFIXES);
    compiled_suffixes.extend_from_slice(compiled);
    Profile {
        conditions: owned(&CONDITIONS),
        main_fields: owned(&MAIN_FIELDS),
        alias_fields: owned(&ALIAS_FIELDS),
        kept: owned(&[CSS_MODULE_PATH, COMPONENTS_PATH, DEPENDENCIES]),
        compiled_suffixes,
        env_prefix: ENV_PREFIX.to_owned(),
        mode: MODE.to_owned(),
        is_serving_dependencies: true,
    }
}

/// The project being served.
pub(crate) struct App {
    pub(crate) args: Args,
    pub(crate) dependencies: Arc<Dependencies>,
    files: Arc<Files>,
    pages: Mutex<Vec<Arc<Page>>>,
    instance: String,
}

impl App {
    pub(crate) fn new(args: Args) -> Result<Self> {
        let instance = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|since| format!("{:x}", since.as_millis()))
            .map_err(|_| Error::Stopped("the clock"))?;
        let transform = args.transform.as_deref();
        let dependencies = Arc::new(Dependencies::new(args.root.clone(), &args.define_pairs));
        let files = Arc::new(Files {
            compiler: Compiler::start(&args.node, &args.root, &args.pages, transform)?,
            dependencies: Arc::clone(&dependencies),
            root: args.root.clone(),
            origin: format!("http://localhost:{}", args.port),
            aliases: args.aliases.clone(),
            has_transform: transform.is_some(),
        });
        Ok(Self {
            args,
            dependencies,
            files,
            pages: Mutex::default(),
            instance,
        })
    }

    /// Tells the browsers of every page what needs no answer.
    pub(crate) fn notify(&self, message: &ToPage) {
        let pages = self.pages.lock().unwrap_or_else(PoisonError::into_inner);
        for page in pages.iter() {
            page.notify(message);
        }
    }

    pub(crate) fn origin(&self) -> String {
        format!("http://localhost:{}", self.args.port)
    }

    pub(crate) fn page(&self, index: usize) -> Option<Arc<Page>> {
        let pages = self.pages.lock().unwrap_or_else(PoisonError::into_inner);
        pages.get(index).cloned()
    }

    /// The page whose entry is `file`, started and its dependencies bundled at the first ask.
    pub(crate) fn open(&self, file: &Path) -> Result<Arc<Page>> {
        let entry = ModuleId::from_path(&canonical(file)?)?;
        let mut pages = self.pages.lock().unwrap_or_else(PoisonError::into_inner);
        let open = pages.iter().find(|page| page.entry == entry.as_str());
        if let Some(page) = open {
            return Ok(Arc::clone(page));
        }
        let config = Config {
            root: self.args.root.clone(),
            entry,
            framework: None,
            hold: None,
            watched: self.args.watched.clone(),
            ignored: Vec::new(),
            aliases: self.args.aliases.clone(),
            defines: self.args.defines.clone(),
            modules: Vec::new(),
            is_adopting: false,
            module_format: hot_core::ModuleFormat::Esm,
            profile: profile(&self.args.compiled),
        };
        let index = pages.len();
        let files = Arc::clone(&self.files);
        let compile: Arc<Compile> =
            Arc::new(move |id: &str, source: &str| files.compile(index, id, source));
        let page = Page::start(index, self.instance.clone(), config, compile);
        pages.push(Arc::clone(&page));
        self.crawl(&page)?;
        Ok(page)
    }

    /// Reads every module the entry reaches, and bundles all the dependencies they import that
    /// may be, in one build. A module that fails is left for the browser to ask for, which says why.
    fn crawl(&self, page: &Page) -> Result<()> {
        let mut queue = VecDeque::from([page.entry.clone()]);
        let mut seen: HashSet<String> = queue.iter().cloned().collect();
        let mut dependencies = BTreeSet::new();
        while let Some(id) = queue.pop_front() {
            let Ok((module, code)) = self.code(page, &id) else {
                continue;
            };
            rewrite_imports(&module, &code, |specifier| {
                if is_module(specifier) {
                    if self.is_bundled(specifier) {
                        dependencies.insert(PathBuf::from(specifier));
                    } else if seen.insert(specifier.to_owned()) {
                        queue.push_back(specifier.to_owned());
                    }
                }
                Ok(specifier.to_owned())
            })?;
        }
        self.dependencies
            .prepare(page.index, &dependencies, |file| {
                file.to_str().is_some_and(is_commonjs)
            })
    }

    /// Whether a module is a file of an installed package that a bundle can serve.
    fn is_bundled(&self, id: &str) -> bool {
        let (path, query) = split(id);
        let is_dependency = query.is_none() && path.contains(DEPENDENCY_FOLDER);
        is_dependency && (is_commonjs(id) || self.dependencies.is_bundled_ahead(Path::new(path)))
    }

    /// A module's code with the specifiers the core gives.
    fn code(&self, page: &Page, id: &str) -> Result<(ModuleId, String)> {
        let module = module_id(id)?;
        if let Some((behind, kind)) = typed(id) {
            // The core knows the module it is a form of, and so says when that changes
            let code = page.fetch(&behind)?;
            return Ok((module, assets::typed_module(&behind, kind, &code)?));
        }
        let (path, query) = split(id);
        let is_url = query == Some("url");
        let code = if is_url {
            assets::file_url(&self.origin(), path)?
        } else {
            page.fetch(id)?
        };
        // A package that mounts is not the module that mounts the page
        let mounting = (!path.contains(DEPENDENCY_FOLDER))
            .then(|| remounting(&code))
            .flatten();
        let code = match mounting {
            Some(mounting) => {
                page.mounts(id);
                mounting
            }
            None => code,
        };
        Ok((module, code))
    }

    /// A module as the browser runs it: imports are URLs, and `import.meta.hot` is its own.
    pub(crate) fn serve_module(&self, page: &Page, id: &str) -> Result<String> {
        let (module, code) = self.code(page, id)?;
        let imports = Imports::read(&module, &code)?;
        let specifiers = imports.imports.iter().chain(&imports.loads);
        let dependencies = specifiers
            .filter(|specifier| is_commonjs(specifier))
            .map(PathBuf::from)
            .collect();
        self.dependencies.ensure(page.index, &dependencies)?;
        let mut commonjs = HashMap::new();
        let mut css_modules = HashSet::new();
        let mut served = rewrite_imports(&module, &code, |specifier| {
            if !is_module(specifier) {
                return Ok(specifier.to_owned());
            }
            let url = page.url(specifier);
            let (path, query) = split(specifier);
            let is_plain_css_module = query.is_none() && is_css_module(path);
            if is_commonjs(specifier) {
                commonjs.insert(url.clone(), path.to_owned());
            } else if is_plain_css_module {
                css_modules.insert(url.clone());
            }
            Ok(url)
        })?;
        if !css_modules.is_empty() {
            served = bind_live(&module, &served, |url| css_modules.contains(url))?;
        }
        if !commonjs.is_empty() {
            let names = |url: &str| {
                let file = commonjs.get(url);
                file.map_or_else(Vec::new, |file| self.files.compiler.names(file))
            };
            served = bind_commonjs(&module, &served, |url| commonjs.contains_key(url), names)?;
        }
        let about = serde_json::to_string(&About {
            id,
            imports: &imports,
        })?;
        // On one line with the module's first, so source map lines still hold
        Ok(format!(
            "import.meta.hot = globalThis.webHot({about});{served}"
        ))
    }

    /// Whether a browser may read the file: it is one of the project's.
    pub(crate) fn is_served_file(&self, file: &Path) -> bool {
        let Ok(file) = canonical(file) else {
            return false;
        };
        let folders = [&self.args.root, &self.args.pages];
        folders
            .into_iter()
            .chain(&self.args.watched)
            .any(|folder: &PathBuf| file.starts_with(folder))
    }
}

/// What a page is told of a module as it runs.
#[derive(Serialize)]
struct About<'a> {
    id: &'a str,
    #[serde(flatten)]
    imports: &'a Imports,
}

/// Whether a rewritten specifier is a module: its id, not a path of the server.
fn is_module(specifier: &str) -> bool {
    let is_the_servers = specifier == MOUNTS_PATH
        || specifier == CSS_MODULE_PATH
        || specifier == COMPONENTS_PATH
        || specifier.starts_with(DEPENDENCIES);
    !is_the_servers && Path::new(split(specifier).0).is_absolute()
}

/// Whether a module is a `CommonJS` file of an installed package, which is served bundled.
fn is_commonjs(id: &str) -> bool {
    let (path, query) = split(id);
    let is_dependency = query.is_none() && path.contains(DEPENDENCY_FOLDER);
    is_dependency
        && std::fs::read_to_string(path)
            .is_ok_and(|code| hot_core::is_commonjs(Path::new(path), &code))
}

fn module_id(id: &str) -> Result<ModuleId> {
    Ok(serde_json::from_value(serde_json::Value::String(
        id.to_owned(),
    ))?)
}

#[cfg(test)]
mod tests;
