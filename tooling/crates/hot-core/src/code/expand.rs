//! What the bundler adds to `import.meta`: `import.meta.glob` and `import.meta.env` are replaced
//! in the text, before the module's imports are rewritten, by plain JavaScript that holds on the
//! same lines. A glob becomes ordinary imports, so resolution and the graph treat them as any
//! other.

use std::path::{Path, PathBuf};

use oxc::allocator::Allocator;
use oxc::ast::ast::{CallExpression, Expression, StaticMemberExpression};
use oxc::ast_visit::{walk, Visit};
use oxc::parser::Parser;
use oxc::span::Span;

use crate::code::transform::{splice, Edit, Language};
use crate::config::{Defines, Mapping, Profile};
use crate::error::{Error, Result};
use crate::module_id::ModuleId;

mod env;
mod glob;

use env::Environment;

/// What a text must hold for there to be anything to replace.
const MARKERS: [&str; 2] = ["import.meta.glob", "import.meta.env"];

/// The project's side of the replacements.
pub(crate) struct Expander {
    root: PathBuf,
    bases: glob::Bases,
    env: Environment,
    defines: Defines,
}

enum Found<'a> {
    Glob(glob::Request<'a>),
    Env,
}

struct Finder<'a, 'd> {
    defines: &'d Defines,
    found: Vec<(Span, Found<'a>)>,
    failure: Option<String>,
}

impl<'a> Visit<'a> for Finder<'a, '_> {
    fn visit_call_expression(&mut self, call: &CallExpression<'a>) {
        if is_meta_member(&call.callee, "glob") {
            match glob::Request::read(call) {
                Ok(request) => self.found.push((call.span, Found::Glob(request))),
                Err(reason) => self.failure = Some(reason),
            }
            return;
        }
        walk::walk_call_expression(self, call);
    }

    fn visit_static_member_expression(&mut self, member: &StaticMemberExpression<'a>) {
        let is_env =
            member.property.name == "env" && matches!(member.object, Expression::ImportMeta(_));
        if is_env {
            self.found.push((member.span, Found::Env));
            return;
        }
        // A defined variable is left whole for the define, which wins over the environment
        let is_defined_variable = is_meta_member(&member.object, "env")
            && self.defines.is_env_defined(&member.property.name);
        if is_defined_variable {
            return;
        }
        walk::walk_static_member_expression(self, member);
    }
}

fn is_meta_member(expression: &Expression<'_>, name: &str) -> bool {
    let Expression::StaticMemberExpression(member) = expression else {
        return false;
    };
    member.property.name == name && matches!(member.object, Expression::ImportMeta(_))
}

impl Expander {
    pub(crate) fn new(
        root: &Path,
        profile: &Profile,
        aliases: &[Mapping],
        defines: &Defines,
    ) -> Self {
        Self {
            root: root.to_path_buf(),
            bases: glob::Bases::new(root, aliases),
            env: Environment::load(root, profile),
            defines: defines.clone(),
        }
    }

    /// Reads the environment again, after files changed.
    pub(crate) fn refresh(&mut self, profile: &Profile) {
        self.env = Environment::load(&self.root, profile);
    }

    /// Returns `source` with the replacements made, or `None` when there are none to make.
    pub(crate) fn expand(
        &self,
        id: &ModuleId,
        source: &str,
        language: Language,
    ) -> Result<Option<String>> {
        if !MARKERS.iter().any(|marker| source.contains(marker)) {
            return Ok(None);
        }
        let failed = |message: String| Error::Transform {
            id: id.to_string(),
            message,
        };
        let allocator = Allocator::default();
        let parsed = Parser::new(&allocator, source, language.source_type()).parse();
        let mut finder = Finder {
            defines: &self.defines,
            found: Vec::new(),
            failure: None,
        };
        finder.visit_program(&parsed.program);
        if let Some(reason) = finder.failure {
            return Err(failed(reason));
        }
        // A text that does not parse is reported by the transform that follows
        if finder.found.is_empty() {
            return Ok(None);
        }
        let mut imports = String::new();
        let mut edits: Vec<Edit> = Vec::with_capacity(finder.found.len());
        for (i_call, (span, found)) in finder.found.into_iter().enumerate() {
            let mut replacement = match found {
                Found::Env => self.env.literal().to_owned(),
                Found::Glob(request) => {
                    let expansion = request.expand(&self.bases, id, i_call).map_err(failed)?;
                    imports.push_str(&expansion.imports);
                    expansion.object
                }
            };
            let replaced = span.source_text(source);
            // The lines stay where the source map has them
            let lines = replaced.matches('\n').count();
            replacement.push_str(&"\n".repeat(lines));
            edits.push((span, format!("({replacement})")));
        }
        let code = splice(source, edits).ok_or_else(|| failed("bad position".to_owned()))?;
        Ok(Some(format!("{imports}{code}")))
    }
}

#[cfg(test)]
mod tests;
