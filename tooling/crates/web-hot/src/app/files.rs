//! How a file the core cannot read as a script becomes a module.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use hot_core::{jsx_import_source, strip_types, Mapping, ModuleId};

use crate::app::{is_commonjs, module_id, COMPILED_SUFFIXES};
use crate::bundle::compiler::{Compiled, Compiler, Css, JobKind, Made, Reply, Request};
use crate::bundle::deps::Dependencies;
use crate::error::{Error, Result};
use crate::serve::assets::css::{with_addresses, Sheet, Style, PART_QUERY};
use crate::serve::assets::css_module::{css_module, is_css_module, is_stylesheet, Scoped};
use crate::serve::assets::{self, json};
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
    pub(super) aliases: Vec<Mapping>,
    /// Whether the project has a transform, which is offered every file that is no Svelte.
    pub(super) has_transform: bool,
}

/// What an import wants of a file, when its query is one the server gives itself.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Asked {
    /// The rules, for the stylesheet that imports it.
    Part,
    /// `?inline`: the text, which the page does not get.
    Text,
}

impl Asked {
    const ALL: [(&str, Self); 2] = [(PART_QUERY, Self::Part), ("inline", Self::Text)];

    fn in_query(query: Option<&str>) -> Option<Self> {
        let query = query?;
        let found = Self::ALL.into_iter().find(|(known, _)| *known == query);
        found.map(|(_, asked)| asked)
    }
}

/// A stylesheet as the project's build would have it, before its addresses are the server's.
struct Styled {
    css: Result<Css>,
    inputs: Vec<ModuleId>,
}

/// The ids of files, those that are no Unicode left out.
fn ids(files: &[PathBuf]) -> impl Iterator<Item = ModuleId> + '_ {
    files
        .iter()
        .filter_map(|file| ModuleId::from_path(file).ok())
}

impl Files {
    fn style<'a>(&'a self, file: &'a Path) -> Style<'a> {
        Style {
            origin: &self.origin,
            folder: file.parent().unwrap_or(file),
            aliases: &self.aliases,
        }
    }

    fn is_sass(file: &str) -> bool {
        matches!(extension(file), Some("scss" | "sass"))
    }

    /// The CSS of `file`, through the project's transform as a stylesheet, whatever the file is: a
    /// component's styles go as `App.svelte.css`, a neighbour of the component.
    fn styled(&self, file: &str, source: &str) -> Styled {
        let plain = |inputs| Styled {
            css: Ok(Css {
                text: source.to_owned(),
                names: None,
            }),
            inputs,
        };
        let is_offered = self.has_transform || Self::is_sass(file);
        if !is_offered {
            return plain(Vec::new());
        }
        let id = if is_stylesheet(file) {
            file.to_owned()
        } else {
            format!("{file}.css")
        };
        let Reply { made, inputs } = self.compiler.ask(Request {
            kind: JobKind::Transform,
            id: &id,
            file,
            source,
            jsx_import_source: None,
        });
        match made {
            Ok(Made::Css(css)) => Styled {
                css: Ok(css),
                inputs,
            },
            Ok(Made::Declined | Made::Code(_)) => plain(inputs),
            Err(error) => Styled {
                css: Err(error),
                inputs,
            },
        }
    }

    /// The module of a stylesheet that `css` became, and the files it is made of.
    fn sheet_module(
        &self,
        id: &str,
        css: Css,
        inputs: &mut Vec<ModuleId>,
    ) -> Result<(String, bool)> {
        let (file, query) = split(id);
        let style = self.style(Path::new(file));
        let sheet = Sheet::read(&css.text, style);
        inputs.extend(ids(&sheet.files));
        match Asked::in_query(query) {
            Some(Asked::Part) => return Ok((sheet.part()?, false)),
            Some(Asked::Text) => return Ok((sheet.text()?, false)),
            None => {}
        }
        if !is_css_module(file) {
            return Ok((sheet.module(id)?, true));
        }
        let scoped = self.scoped(file, sheet.rules(), css.names, inputs)?;
        Ok((css_module(id, sheet, scoped)?, true))
    }

    /// The rules of a CSS module scoped: by the transform, or by the project's Vite, or else here.
    fn scoped(
        &self,
        file: &str,
        rules: &str,
        names: Option<BTreeMap<String, String>>,
        inputs: &mut Vec<ModuleId>,
    ) -> Result<Scoped> {
        if let Some(names) = names {
            return Ok(Scoped::by_project(rules.to_owned(), names));
        }
        let mut reply = self.compiler.ask(Request {
            kind: JobKind::CssModule,
            id: file,
            file,
            source: rules,
            jsx_import_source: None,
        });
        inputs.append(&mut reply.inputs);
        match reply.made? {
            Made::Css(Css {
                text,
                names: Some(names),
            }) => Ok(Scoped::by_project(text, names)),
            _ => Scoped::by_server(file, rules, self.style(Path::new(file))),
        }
    }

    /// The module of a stylesheet, which takes its own updates unless another one asks for its rules.
    fn stylesheet(&self, id: &str, styled: Styled) -> Compiled {
        let Styled { css, mut inputs } = styled;
        let made = css.and_then(|css| self.sheet_module(id, css, &mut inputs));
        let is_self_accepting = made.as_ref().is_ok_and(|(_, is_accepting)| *is_accepting);
        Compiled {
            code: made.map(|(code, _)| code),
            inputs,
            is_self_accepting,
        }
    }

    /// A component, whose styles go the way of a stylesheet and are in the page once the module runs,
    /// after those of the components it imports, as in a build.
    fn component(&self, file: &str, source: &str) -> Compiled {
        let (script, mut inputs) = self.compiler.compile(file, source);
        let code = script.and_then(|script| {
            let style = self.style(Path::new(file));
            if script.is_style_injected {
                let (source, files) = with_addresses(source, style);
                inputs.extend(ids(&files));
                return Ok(self.compiler.compile(file, &source).0?.code);
            }
            let Some(css) = script.css else {
                return Ok(script.code);
            };
            let mut styled = self.styled(file, &css);
            inputs.append(&mut styled.inputs);
            let sheet = Sheet::read(&styled.css?.text, style);
            inputs.extend(ids(&sheet.files));
            // On one line with the component's first, so source map lines still hold
            let put = format!(
                "globalThis.webHotStyle({}, {});",
                serde_json::to_string(file)?,
                sheet.expression()?
            );
            Ok(format!("{}{put}{}", sheet.imports()?, script.code))
        });
        Compiled {
            inputs,
            ..code.into()
        }
    }

    /// A bundled dependency: the module of its bundle, made from every file in it.
    fn bundle(&self, page: usize, file: &str) -> Compiled {
        let entry = match self.dependencies.entry(page, Path::new(file)) {
            Ok(entry) => entry,
            Err(error) => return Err(error).into(),
        };
        let inputs = ids(&entry.files).collect();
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
        let source = assets::without_mark(source);
        let (file, query) = split(id);
        let path = Path::new(file);
        let is_ahead = query.is_none() && self.dependencies.is_bundled_ahead(path);
        let is_bundled = is_commonjs(id) || (is_ahead && self.dependencies.has(page, path));
        if is_bundled {
            return self.bundle(page, file);
        }
        // First imported after the page's build, so served as it is
        if is_ahead {
            return self.by_kind(id, source);
        }
        let is_part = Asked::in_query(query) == Some(Asked::Part);
        if is_part {
            return self.stylesheet(id, self.styled(file, source));
        }
        let is_plain = query.is_none();
        let is_svelte = is_rune_module(file) || extension(file) == Some(COMPONENT);
        let is_document = extension(file) == Some(DOCUMENT);
        let is_built_in = is_plain && (Self::is_sass(file) || is_document);
        let is_offered = !(is_plain && is_svelte) && (self.has_transform || is_built_in);
        if !is_offered {
            return self.by_kind(id, source);
        }
        self.transformed(id, source, is_document)
    }

    /// The module of a file the transform is asked about.
    fn transformed(&self, id: &str, source: &str, is_document: bool) -> Compiled {
        let jsx = is_document.then(|| jsx_import_source(&self.root)).flatten();
        let Reply { made, mut inputs } = self.compiler.ask(Request {
            kind: JobKind::Transform,
            id,
            file: id,
            source,
            jsx_import_source: jsx.as_deref(),
        });
        if is_document {
            inputs.extend(ModuleId::from_path(&self.root.join(TSCONFIG)).ok());
        }
        match made {
            Ok(Made::Code(script)) => Compiled {
                inputs,
                ..Ok(script.code).into()
            },
            Ok(Made::Css(css)) => self.stylesheet(
                id,
                Styled {
                    css: Ok(css),
                    inputs,
                },
            ),
            Ok(Made::Declined) => {
                let mut compiled = self.by_kind(id, source);
                // Those read to find that the transform leaves the file alone
                compiled.inputs.append(&mut inputs);
                compiled
            }
            Err(error) => Compiled {
                inputs,
                ..Err(error).into()
            },
        }
    }

    fn by_kind(&self, id: &str, source: &str) -> Compiled {
        let (file, _) = split(id);
        match extension(file) {
            Some(COMPONENT) => self.component(file, source),
            _ if is_rune_module(file) => {
                let (script, inputs) = self.compiler.compile(file, source);
                Compiled {
                    inputs,
                    ..script.map(|script| script.code).into()
                }
            }
            // A script asked about in a way nothing knows is the script
            Some("ts" | "tsx" | "mts" | "js" | "mjs") => module_id(file)
                .and_then(|module: ModuleId| Ok(strip_types(&module, source)?))
                .into(),
            Some("css") => self.stylesheet(
                id,
                Styled {
                    css: Ok(Css {
                        text: source.to_owned(),
                        names: None,
                    }),
                    inputs: Vec::new(),
                },
            ),
            Some("json") => json::module(source)
                .map_err(|error| named(file, &error))
                .into(),
            _ => assets::file_url(&self.origin, file).into(),
        }
    }
}

/// A failure with the file it is about.
fn named(file: &str, error: &Error) -> Error {
    Error::Module(format!("{file}: {error}"))
}
