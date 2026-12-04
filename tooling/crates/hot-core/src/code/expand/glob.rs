//! `import.meta.glob`, as Vite reads it: relative and root absolute patterns, `!` ones that take
//! files away, and the options `eager`, `import` and `query`.

use std::collections::BTreeSet;
use std::fmt::Write as _;
use std::path::Path;

use globset::{GlobBuilder, GlobSet, GlobSetBuilder};
use oxc::ast::ast::{
    Argument, ArrayExpressionElement, CallExpression, Expression, ObjectExpression,
    ObjectPropertyKind,
};

use crate::module_id::ModuleId;

mod walk;

const NEGATION: char = '!';
const QUERY_START: char = '?';
const USAGE: &str = "import.meta.glob takes literal patterns and, in an object literal, the \
                     literal options eager, import and query";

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
        root: &Path,
        importer: &ModuleId,
        i_call: usize,
    ) -> Result<Expansion, String> {
        let mut imports = String::new();
        let mut entries = Vec::new();
        for (i_file, key) in self.matches(root, importer)?.into_iter().enumerate() {
            let query = self.query.map_or_else(String::new, |query| {
                format!("{QUERY_START}{}", query.trim_start_matches(QUERY_START))
            });
            let specifier = quoted(&format!("{key}{query}"))?;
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

    /// The matching files as Vite names them: from the root for a pattern that starts there, else
    /// from the importer's folder.
    fn matches(&self, root: &Path, importer: &ModuleId) -> Result<BTreeSet<String>, String> {
        let root = ModuleId::from_path(root).map_err(|error| error.to_string())?;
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
            .map(|pattern| pattern.trim_start_matches(NEGATION))
            .map(|pattern| walk::absolute(pattern, root.as_str(), folder))
            .collect::<Result<Vec<_>, _>>()?;
        let excluded = matcher(&excluded)?;
        let mut found = BTreeSet::new();
        for pattern in included {
            let full = walk::absolute(pattern, root.as_str(), folder)?;
            let wanted = matcher(std::slice::from_ref(&full))?;
            for file in walk::files(&full) {
                let is_taken = file != importer.as_str()
                    && wanted.is_match(&file)
                    && !excluded.is_match(&file);
                if is_taken {
                    let is_rooted = pattern.starts_with('/');
                    let from = if is_rooted { root.as_str() } else { folder };
                    found.insert(walk::key(&file, from, is_rooted));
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
