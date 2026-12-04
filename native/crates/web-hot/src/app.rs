//! The served project: its pages, and how a module becomes what a browser runs.

use std::collections::{BTreeSet, HashSet, VecDeque};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{SystemTime, UNIX_EPOCH};

use hot_core::{canonical, rewrite_imports, Config, ModuleId, Profile};

use crate::args::Args;
use crate::bundle::compiler::Compiler;
use crate::bundle::deps::Dependencies;
use crate::error::{Error, Result};
use crate::serve::assets::{self, Style};
use crate::serve::page::{Compile, Page};
use crate::urls::{dependency_file, slashed, split};
use crate::wire::ToPage;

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
/// Where the server answers with [`browser/mounts.js`].
pub(crate) const MOUNTS_PATH: &str = "/@web-hot/mounts.js";
const MOUNT_IMPORT: &str = "import { mount } from \"external:";
const STYLESHEET: &str = ".css";

fn profile() -> Profile {
    let owned = |values: &[&str]| values.iter().map(ToString::to_string).collect();
    Profile {
        conditions: owned(&CONDITIONS),
        main_fields: owned(&MAIN_FIELDS),
        alias_fields: owned(&ALIAS_FIELDS),
        kept: Vec::new(),
        compiled_suffixes: owned(&COMPILED_SUFFIXES),
        env_prefix: ENV_PREFIX.to_owned(),
        mode: MODE.to_owned(),
    }
}

/// The project being served.
pub(crate) struct App {
    pub(crate) args: Args,
    pub(crate) dependencies: Dependencies,
    compile: Arc<Compile>,
    pages: Mutex<Vec<Arc<Page>>>,
    instance: String,
}

/// Turns a file the core cannot read as a script into a module.
fn compile_file(compiler: &Compiler, origin: &str, id: &str, source: &str) -> Result<String> {
    let path = Path::new(id);
    let style = Style {
        origin,
        folder: path.parent().unwrap_or(path),
    };
    match path.extension().and_then(|extension| extension.to_str()) {
        Some("svelte") => compiler.compile(id, &style.rewrite_component(source)),
        Some("ts" | "js") => compiler.compile(id, source),
        Some("css") => assets::stylesheet(id, source, style),
        Some("json") => assets::json(source),
        _ => assets::file_url(origin, id),
    }
}

/// The mount import of a module that mounts a page, made one that remembers, and the module made
/// its own boundary: what it imports that cannot swap by itself unmounts and mounts again.
fn remounting(code: &str) -> Option<String> {
    let (before, rest) = code.split_once(MOUNT_IMPORT)?;
    let (target, after) = rest.split_once("\";")?;
    if !target.contains("/svelte/") {
        return None;
    }
    Some(format!(
        "{before}import {{ mount as mountPage, tick, unmount }} from \"external:{target}\";\
         import {{ createMounts }} from \"{MOUNTS_PATH}\";const {{ mount, unmountAll }} = \
         createMounts({{ mount: mountPage, tick, unmount }});\
         import.meta.hot.accept();import.meta.hot.dispose(unmountAll);{after}"
    ))
}

impl App {
    pub(crate) fn new(args: Args) -> Result<Self> {
        let instance = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|since| format!("{:x}", since.as_millis()))
            .map_err(|_| Error::Stopped("the clock"))?;
        let compiler = Compiler::start(&args.node, &args.root)?;
        let origin = format!("http://localhost:{}", args.port);
        let compile: Arc<Compile> =
            Arc::new(move |id: &str, source: &str| compile_file(&compiler, &origin, id, source));
        let dependencies = Dependencies::new(args.root.clone())?;
        Ok(Self {
            args,
            dependencies,
            compile,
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
            watched: self.args.watched.clone(),
            ignored: Vec::new(),
            aliases: self.args.aliases.clone(),
            modules: Vec::new(),
            profile: profile(),
        };
        let page = Page::start(
            pages.len(),
            self.instance.clone(),
            config,
            Arc::clone(&self.compile),
        );
        pages.push(Arc::clone(&page));
        self.crawl(&page)?;
        Ok(page)
    }

    /// Reads every module the entry reaches, and bundles all their dependencies in one build. A
    /// module that fails is left for the browser to ask for, which says why.
    fn crawl(&self, page: &Page) -> Result<()> {
        let mut queue = VecDeque::from([page.entry.clone()]);
        let mut seen: HashSet<String> = queue.iter().cloned().collect();
        let mut dependencies = BTreeSet::new();
        while let Some(id) = queue.pop_front() {
            let Ok((module, code)) = self.code(page, &id) else {
                continue;
            };
            rewrite_imports(&module, &code, |specifier| {
                if let Some(file) = dependency_file(specifier) {
                    if !is_stylesheet(&file) {
                        dependencies.insert(file);
                    }
                } else {
                    let is_unread = is_module(specifier) && seen.insert(specifier.to_owned());
                    if is_unread {
                        queue.push_back(specifier.to_owned());
                    }
                }
                Ok(specifier.to_owned())
            })?;
        }
        self.dependencies.ensure(page.index, &dependencies)
    }

    /// A module's code with the specifiers the core gives.
    fn code(&self, page: &Page, id: &str) -> Result<(ModuleId, String)> {
        let module = module_id(id)?;
        let (path, query) = split(id);
        let origin = self.origin();
        let is_url = query == Some("url");
        // The core leaves dependencies to the runtime; a stylesheet of one is built here
        let is_foreign_style =
            path.contains("/node_modules/") && query.is_none() && path.ends_with(STYLESHEET);
        let code = if is_url {
            assets::file_url(&origin, path)?
        } else if is_foreign_style {
            let source =
                std::fs::read_to_string(path).map_err(|source| Error::file(path, source))?;
            (self.compile)(path, &source)?
        } else {
            page.fetch(id)?
        };
        let code = match remounting(&code) {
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
        let mut dependencies = BTreeSet::new();
        rewrite_imports(&module, &code, |specifier| {
            let file = dependency_file(specifier).filter(|file| !is_stylesheet(file));
            dependencies.extend(file);
            Ok(specifier.to_owned())
        })?;
        self.dependencies.ensure(page.index, &dependencies)?;
        let served = rewrite_imports(&module, &code, |specifier| {
            let url = match dependency_file(specifier) {
                Some(file) if is_stylesheet(&file) => page.url(&slashed(&file)),
                Some(file) => self
                    .dependencies
                    .url(page.index, &file)
                    .map_err(|error| hot_core::Error::Compile(error.to_string()))?,
                None if is_module(specifier) => page.url(specifier),
                None => specifier.to_owned(),
            };
            Ok(url)
        })?;
        let quoted = serde_json::to_string(id)?;
        // On one line with the module's first, so source map lines still hold
        Ok(format!(
            "import.meta.hot = globalThis.webHot({quoted});{served}"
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

/// Whether a rewritten specifier is a module of the project: its id, not a path of the server.
fn is_module(specifier: &str) -> bool {
    specifier != MOUNTS_PATH && Path::new(split(specifier).0).is_absolute()
}

fn is_stylesheet(file: &Path) -> bool {
    file.to_str().is_some_and(|name| name.ends_with(STYLESHEET))
}

fn module_id(id: &str) -> Result<ModuleId> {
    Ok(serde_json::from_value(serde_json::Value::String(
        id.to_owned(),
    ))?)
}
