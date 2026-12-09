//! How a file the core cannot read as a script becomes a module.

use std::path::{Path, PathBuf};
use std::sync::Arc;

use hot_core::{jsx_import_source, strip_types, ModuleId};

use crate::app::{is_commonjs, module_id, COMPILED_SUFFIXES};
use crate::bundle::compiler::{Compiled, Compiler, JobKind, Made, Reply, Request};
use crate::bundle::deps::Dependencies;
use crate::error::Error;
use crate::serve::assets::css_module::{css_module, is_css_module};
use crate::serve::assets::{self, Style};
use crate::urls::split;

const COMPONENT: &str = "svelte";
const DOCUMENT: &str = "mdx";
const TSCONFIG: &str = "tsconfig.json";

fn extension(file: &str) -> Option<&str> {
    Path::new(file).extension().and_then(|found| found.to_str())
}

fn is_rune_module(file: &str) -> bool {
    COMPILED_SUFFIXES
        .iter()
        .any(|suffix| file.ends_with(suffix))
}

pub(super) struct Files {
    pub(super) compiler: Compiler,
    pub(super) dependencies: Arc<Dependencies>,
    pub(super) root: PathBuf,
    pub(super) origin: String,
    /// Whether the project has a transform, which is offered every file that is no Svelte.
    pub(super) has_transform: bool,
}

impl Files {
    fn style<'a>(&'a self, file: &'a Path) -> Style<'a> {
        Style {
            origin: &self.origin,
            folder: file.parent().unwrap_or(file),
        }
    }

    /// The module of a stylesheet, which accepts its own updates.
    fn stylesheet(&self, id: &str, css: &str) -> Compiled {
        let (file, _) = split(id);
        let style = self.style(Path::new(file));
        let code = if is_css_module(file) {
            css_module(id, css, style)
        } else {
            assets::stylesheet(id, css, style)
        };
        Compiled {
            is_self_accepting: code.is_ok(),
            ..code.into()
        }
    }

    /// A bundled dependency: the module of its bundle, made from every file in it.
    fn bundle(&self, page: usize, file: &str) -> Compiled {
        let entry = match self.dependencies.entry(page, Path::new(file)) {
            Ok(entry) => entry,
            Err(error) => return Err(error).into(),
        };
        let inputs = entry
            .files
            .iter()
            .filter_map(|found| ModuleId::from_path(found).ok())
            .collect();
        let code = serde_json::to_string(&entry.url)
            .map(|url| {
                let all = format!("export * from {url};\n");
                if entry.has_default {
                    format!("{all}export {{ default }} from {url};\n")
                } else {
                    all
                }
            })
            .map_err(Error::from);
        Compiled {
            inputs,
            ..code.into()
        }
    }

    /// Turns a file into a module: with the project's transform, Sass or MDX first, then as its
    /// kind asks.
    pub(super) fn compile(&self, page: usize, id: &str, source: &str) -> Compiled {
        let (file, query) = split(id);
        let path = Path::new(file);
        let extension = extension(file);
        let is_plain = query.is_none();
        let is_ahead = query.is_none() && self.dependencies.is_bundled_ahead(path);
        let is_bundled = is_commonjs(id) || (is_ahead && self.dependencies.has(page, path));
        if is_bundled {
            return self.bundle(page, file);
        }
        // First imported after the page's build, so served as it is
        if is_ahead {
            return self.by_kind(id, source);
        }
        let is_svelte = is_rune_module(file) || extension == Some(COMPONENT);
        let is_built_in = is_plain && matches!(extension, Some("scss" | "sass" | DOCUMENT));
        let is_offered = !(is_plain && is_svelte) && (self.has_transform || is_built_in);
        if !is_offered {
            return self.by_kind(id, source);
        }
        let is_document = extension == Some(DOCUMENT);
        let jsx = is_document.then(|| jsx_import_source(&self.root)).flatten();
        let Reply { made, mut inputs } = self.compiler.ask(Request {
            kind: JobKind::Transform,
            id,
            source,
            jsx_import_source: jsx.as_deref(),
        });
        if is_document {
            inputs.extend(ModuleId::from_path(&self.root.join(TSCONFIG)).ok());
        }
        let mut compiled = match made {
            Ok(Made::Code(code)) => Compiled::from(Ok(code)),
            Ok(Made::Css(css)) => self.stylesheet(id, &css),
            Ok(Made::Declined) => {
                let mut compiled = self.by_kind(id, source);
                // Those read to find that the transform leaves the file alone
                compiled.inputs.append(&mut inputs);
                return compiled;
            }
            Err(error) => Err(error).into(),
        };
        compiled.inputs = inputs;
        compiled
    }

    fn by_kind(&self, id: &str, source: &str) -> Compiled {
        let (file, _) = split(id);
        let path = Path::new(file);
        match extension(file) {
            Some(COMPONENT) => {
                let source = self.style(path).rewrite_component(source);
                self.compiler.compile(file, &source)
            }
            _ if is_rune_module(file) => self.compiler.compile(file, source),
            // A script asked about in a way nothing knows is the script
            Some("ts" | "tsx" | "mts" | "js" | "mjs") => module_id(file)
                .and_then(|module: ModuleId| Ok(strip_types(&module, source)?))
                .into(),
            Some("css") => self.stylesheet(id, source),
            Some("json") => assets::json(source).into(),
            _ => assets::file_url(&self.origin, file).into(),
        }
    }
}
