//! Finished syntax that an engine older than the project's own may not parse: `using` and
//! `await using`, for a host whose engine the command line names.

use oxc::ast::ast::{Program, VariableDeclaration};
use oxc::ast_visit::{walk, Visit};
use oxc::transformer::{EnvOptions, HelperLoaderMode, TransformOptions};

use crate::error::{Error, Result};

/// A module that exports the object oxc calls its helpers on, with the one that `using` needs. It
/// goes on the first line of the module that needs it, so it has no comment and no text of several
/// lines.
const HELPERS: &str = include_str!("lower/using.js");
const EXPORT: &str = "export ";
/// How the printed code calls it.
const HELPER_CALL: &str = "babelHelpers.usingCtx(";

/// What of the syntax an engine lacks. Nothing, unless the command line names an engine.
#[derive(Debug, Clone, Copy, Default)]
pub(crate) struct Lowering {
    has_using: bool,
}

#[derive(Default)]
struct Usings {
    is_found: bool,
}

impl<'a> Visit<'a> for Usings {
    fn visit_variable_declaration(&mut self, declaration: &VariableDeclaration<'a>) {
        self.is_found |= declaration.kind.is_using();
        walk::walk_variable_declaration(self, declaration);
    }
}

impl Lowering {
    /// What `target` lacks: an engine and its version as `node22.19`, `chrome138` or `es2025`,
    /// several with commas between them.
    pub(crate) fn for_target(target: &str) -> Result<Self> {
        let lacking = EnvOptions::from_target(target)
            .map_err(|reason| Error::Usage(format!("--target: {reason}")))?;
        Ok(Self {
            has_using: lacking.es2026.explicit_resource_management,
        })
    }

    /// Whether `program` has syntax to lower.
    pub(crate) fn applies(self, program: &Program<'_>) -> bool {
        if !self.has_using {
            return false;
        }
        let mut usings = Usings::default();
        usings.visit_program(program);
        usings.is_found
    }

    pub(crate) fn apply(self, options: &mut TransformOptions) {
        options.env.es2026.explicit_resource_management = self.has_using;
        options.helper_loader.mode = HelperLoaderMode::External;
    }
}

/// The printed code with what it calls before it, on its first line.
pub(crate) fn with_helpers(code: String) -> String {
    if !code.contains(HELPER_CALL) {
        return code;
    }
    let helpers: String = HELPERS
        .lines()
        .map(str::trim_start)
        .collect::<Vec<_>>()
        .join(" ");
    let helpers = helpers.strip_prefix(EXPORT).unwrap_or(&helpers);
    format!("{helpers} {code}")
}

#[cfg(test)]
mod tests {
    use crate::code::transform::{transform, Language};
    use crate::config::Defines;
    use crate::module_id::ModuleId;

    const HOLDING: &str =
        "export const open = () => {\n  using file = take();\n  return file;\n};\n";

    fn served(target: Option<&str>, language: Language, source: &str) -> String {
        let id: ModuleId = serde_json::from_str("\"C:/project/main.ts\"").unwrap();
        let mut defines = Defines::default();
        if let Some(target) = target {
            defines = defines.for_engine(target).unwrap();
        }
        let mut keep = |specifier: &str| Ok(specifier.to_owned());
        transform(&id, source, language, &defines, Some(&mut keep)).unwrap()
    }

    #[test]
    fn an_older_engine_is_given_no_using_and_what_replaces_it_on_the_first_line() {
        for language in [Language::TypeScript, Language::JavaScript] {
            for target in ["node22.19", "node22.19.0,es2025"] {
                let code = served(Some(target), language, HOLDING);
                assert!(!code.contains("using file"), "{code}");
                let first = code.lines().next().unwrap();
                assert!(first.starts_with("const babelHelpers = { usingCtx() {"));
                assert!(first.ends_with("export const open = () => {"), "{first}");
            }
        }
    }

    #[test]
    fn an_engine_that_parses_it_and_code_without_it_get_what_was_written() {
        for target in [None, Some("node26"), Some("esnext")] {
            assert_eq!(served(target, Language::JavaScript, HOLDING), HOLDING);
        }
        let plain = "// using\nexport const using = 1\n";
        assert_eq!(
            served(Some("node22.19"), Language::JavaScript, plain),
            plain
        );
    }

    #[test]
    fn a_target_that_is_no_engine_is_refused() {
        assert!(Defines::default().for_engine("vscode1.105").is_err());
    }
}
