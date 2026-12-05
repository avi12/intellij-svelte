//! `import.meta.glob`, as Vite reads it: relative, root absolute and aliased patterns, `!` ones
//! that take files away, and the options `eager`, `import` and `query`.

use std::collections::BTreeMap;
use std::fmt::Write as _;
use std::path::Path;

use globset::{GlobBuilder, GlobSet, GlobSetBuilder};
use oxc::ast::ast::{
    Argument, ArrayExpressionElement, CallExpression, Expression, ObjectExpression,
    ObjectPropertyKind,
};

use crate::config::Mapping;
use crate::module_id::ModuleId;

mod walk;

const NEGATION: char = '!';
const QUERY_START: char = '?';
const USAGE: &str = "import.meta.glob takes literal patterns and, in an object literal, the \
                     literal options eager, import and query";

/// Where patterns start: the root, and what each alias stands for, as module ids write paths.
pub(super) struct Bases {
    root: String,
    aliases: Vec<(String, String)>,
}

/// How a pattern starts, which decides how its files are named.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Start {
    Relative,
    Rooted,
    Aliased,
}

fn slashed(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/")
}

impl Bases {
    pub(super) fn new(root: &Path, aliases: &[Mapping]) -> Self {
        Self {
            root: slashed(root),
            aliases: aliases
                .iter()
                .map(|(find, target)| (find.clone(), slashed(target)))
                .collect(),
        }
    }

    /// The pattern as an absolute one, and how it started.
    fn absolute(&self, pattern: &str, folder: &str) -> Result<(String, Start), String> {
        let aliased = self.aliases.iter().find_map(|(find, target)| {
            let rest = pattern.strip_prefix(find.as_str())?;
            (rest.is_empty() || rest.starts_with('/')).then_some((target, rest))
        });
        if let Some((target, rest)) = aliased {
            let full = walk::absolute(&format!("/{rest}"), target, folder)?;
            return Ok((full, Start::Aliased));
        }
        let start = if pattern.starts_with('/') {
            Start::Rooted
        } else {
            Start::Relative
        };
        Ok((walk::absolute(pattern, &self.root, folder)?, start))
    }

    /// The file's key in the object, as Vite writes it, and the specifier it is imported by.
    fn named(&self, file: &str, folder: &str, start: Start) -> (String, String) {
        match start {
            Start::Relative => {
                let key = walk::key(file, folder, false);
                (key.clone(), key)
            }
            Start::Rooted => {
                let key = walk::key(file, &self.root, true);
                (key.clone(), key)
            }
            // Named from the root, as Vite does, and imported by its path, which may lie outside
            Start::Aliased => {
                let key = walk::key(file, &self.root, false);
                let key = key
                    .strip_prefix('.')
                    .filter(|rest| rest.starts_with('/'))
                    .map_or_else(|| key.clone(), ToOwned::to_owned);
                (key, file.to_owned())
            }
        }
    }
}

/// One call of `import.meta.glob`.
pub(super) struct Request<'a> {
    patterns: Vec<&'a str>,
    is_eager: bool,
    export: Option<&'a str>,
    query: Option<&'a str>,
}

/// What stands in for a call: imports for the top of the module, and the object in its place.
pub(super) struct Expansion {
    pub(super) imports: String,
    pub(super) object: String,
}

impl<'a> Request<'a> {
    pub(super) fn read(call: &CallExpression<'a>) -> Result<Self, String> {
        let usage = || USAGE.to_owned();
        let mut arguments = call.arguments.iter();
        let patterns = match arguments.next() {
            Some(Argument::StringLiteral(pattern)) => {
                vec![pattern.value.as_str().ok_or_else(usage)?]
            }
            Some(Argument::ArrayExpression(list)) => list
                .elements
                .iter()
                .map(|element| match element {
                    ArrayExpressionElement::StringLiteral(pattern) => pattern.value.as_str(),
                    _ => None,
                })
                .collect::<Option<_>>()
                .ok_or_else(usage)?,
            _ => return Err(usage()),
        };
        let mut request = Self {
            patterns,
            is_eager: false,
            export: None,
            query: None,
        };
        match arguments.next() {
            None => {}
            Some(Argument::ObjectExpression(options)) => request.set(options).ok_or_else(usage)?,
            Some(_) => return Err(usage()),
        }
        Ok(request)
    }

    fn set(&mut self, options: &ObjectExpression<'a>) -> Option<()> {
        for property in &options.properties {
            let ObjectPropertyKind::ObjectProperty(property) = property else {
                return None;
            };
            let name = property.key.static_name()?;
            match (name.as_str()?, &property.value) {
                ("eager", Expression::BooleanLiteral(value)) => self.is_eager = value.value,
                ("import", Expression::StringLiteral(value)) => {
                    self.export = value.value.as_str();
                }
                ("query", Expression::StringLiteral(value)) => self.query = value.value.as_str(),
                _ => return None,
            }
        }
        Some(())
    }

    /// Writes the object of the files that match now. `i_call` keeps the names of two calls in one
    /// module apart.
    pub(super) fn expand(
        &self,
        bases: &Bases,
        importer: &ModuleId,
        i_call: usize,
    ) -> Result<Expansion, String> {
        let mut imports = String::new();
        let mut entries = Vec::new();
        let found = self.matches(bases, importer)?;
        for (i_file, (key, specifier)) in found.into_iter().enumerate() {
            let query = self.query.map_or_else(String::new, |query| {
                format!("{QUERY_START}{}", query.trim_start_matches(QUERY_START))
            });
            let specifier = quoted(&format!("{specifier}{query}"))?;
            let member = self
                .export
                .filter(|export| *export != "*")
                .map(|export| quoted(export).map(|export| format!("[{export}]")))
                .transpose()?;
            let value = if self.is_eager {
                let name = format!("__hot_glob_{i_call}_{i_file}");
                write!(imports, "import * as {name} from {specifier};")
                    .map_err(|error| error.to_string())?;
                format!("{name}{}", member.unwrap_or_default())
            } else {
                let then = member.map_or_else(String::new, |member| {
                    format!(".then(module => module{member})")
                });
                format!("() => import({specifier}){then}")
            };
            entries.push(format!("{}: {value}", quoted(&key)?));
        }
        Ok(Expansion {
            imports,
            object: format!("{{{}}}", entries.join(", ")),
        })
    }

    /// The matching files as Vite names them, each with its specifier: from the root for a
    /// pattern that starts there or with an alias, else from the importer's folder.
    fn matches(
        &self,
        bases: &Bases,
        importer: &ModuleId,
    ) -> Result<BTreeMap<String, String>, String> {
        let folder = importer
            .as_str()
            .rsplit_once('/')
            .map_or("", |(folder, _)| folder);
        let (excluded, included): (Vec<&str>, Vec<&str>) = self
            .patterns
            .iter()
            .copied()
            .partition(|pattern| pattern.starts_with(NEGATION));
        let excluded = excluded
            .iter()
            .map(|pattern| bases.absolute(pattern.trim_start_matches(NEGATION), folder))
            .map(|full| full.map(|(full, _)| full))
            .collect::<Result<Vec<_>, _>>()?;
        let excluded = matcher(&excluded)?;
        let mut found = BTreeMap::new();
        for pattern in included {
            let (full, start) = bases.absolute(pattern, folder)?;
            let wanted = matcher(std::slice::from_ref(&full))?;
            for file in walk::files(&full) {
                let is_taken = file != importer.as_str()
                    && wanted.is_match(&file)
                    && !excluded.is_match(&file);
                if is_taken {
                    let (key, specifier) = bases.named(&file, folder, start);
                    found.insert(key, specifier);
                }
            }
        }
        Ok(found)
    }
}

fn matcher(patterns: &[String]) -> Result<GlobSet, String> {
    let mut set = GlobSetBuilder::new();
    for pattern in patterns {
        let glob = GlobBuilder::new(pattern)
            .literal_separator(true)
            .build()
            .map_err(|error| error.to_string())?;
        set.add(glob);
    }
    set.build().map_err(|error| error.to_string())
}

fn quoted(text: &str) -> Result<String, String> {
    serde_json::to_string(text).map_err(|error| error.to_string())
}
