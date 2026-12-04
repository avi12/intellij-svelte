//! TypeScript stripping and import rewriting with oxc.

use oxc::allocator::Allocator;
use oxc::ast_visit::VisitMut;
use oxc::codegen::{Codegen, CodegenOptions};
use oxc::parser::Parser;
use oxc::semantic::SemanticBuilder;
use oxc::span::{SourceType, Span};
use oxc::transformer::{TransformOptions, Transformer};

use crate::code::transform::rewrite::Rewriter;
use crate::error::{Error, Result};
use crate::module_id::ModuleId;

mod rewrite;

/// The language of the text being transformed.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Language {
    TypeScript,
    JavaScript,
}

impl Language {
    pub(crate) fn source_type(self) -> SourceType {
        match self {
            Self::TypeScript => SourceType::ts(),
            Self::JavaScript => SourceType::mjs(),
        }
    }
}

/// Gives the replacement of an import specifier.
pub(crate) type Rewrite<'r> = dyn FnMut(&str) -> Result<String> + 'r;

/// Returns `source` as JavaScript, with every static specifier, every literal dynamic one and
/// every dependency of `import.meta.hot.accept` passed through `rewrite` when there is one.
/// `JavaScript` keeps its text but for those literals, so its source map still holds; `TypeScript`
/// is printed again, with a source map when it is served. The text is parsed once.
pub(crate) fn transform(
    id: &ModuleId,
    source: &str,
    language: Language,
    rewrite: Option<&mut Rewrite<'_>>,
) -> Result<String> {
    let failed = |messages: Vec<String>| Error::Transform {
        id: id.to_string(),
        message: messages.join("; "),
    };
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, source, language.source_type()).parse();
    let is_broken = parsed.fatal_error || !parsed.diagnostics.is_empty();
    if is_broken {
        return Err(failed(
            parsed.diagnostics.iter().map(ToString::to_string).collect(),
        ));
    }
    let mut program = parsed.program;
    let is_typescript = language == Language::TypeScript;
    if is_typescript {
        let scoping = SemanticBuilder::new()
            .with_excess_capacity(2.0)
            .build(&program)
            .semantic
            .into_scoping();
        let options = TransformOptions::default();
        let transformed = Transformer::new(&allocator, id.as_path(), &options)
            .build_with_scoping(scoping, &mut program);
        if !transformed.diagnostics.is_empty() {
            return Err(failed(
                transformed
                    .diagnostics
                    .iter()
                    .map(ToString::to_string)
                    .collect(),
            ));
        }
    }
    let is_served = rewrite.is_some();
    let mut edits = Vec::new();
    if let Some(rewrite) = rewrite {
        let mut rewriter = Rewriter {
            allocator: &allocator,
            rewrite,
            edits: Vec::new(),
            failure: None,
        };
        rewriter.visit_program(&mut program);
        if let Some(error) = rewriter.failure {
            return Err(error);
        }
        edits = rewriter.edits;
    }
    if !is_typescript {
        return splice(source, edits).ok_or_else(|| failed(vec!["bad import position".to_owned()]));
    }
    // A bare file name resolves against the module's own URL
    let source_map_path = id
        .as_path()
        .file_name()
        .filter(|_| is_served)
        .map(Into::into);
    let options = CodegenOptions {
        source_map_path,
        ..CodegenOptions::default()
    };
    let printed = Codegen::new().with_options(options).build(&program);
    Ok(match printed.map {
        Some(map) => format!(
            "{}\n//# sourceMappingURL={}",
            printed.code,
            map.to_data_url()
        ),
        None => printed.code,
    })
}

/// A literal to replace, and the quoted text that replaces it.
pub(crate) type Edit = (Span, String);

pub(crate) fn splice(source: &str, mut edits: Vec<Edit>) -> Option<String> {
    edits.sort_by_key(|(span, _)| span.start);
    let mut code = String::with_capacity(source.len());
    let mut copied = 0;
    for (span, replacement) in edits {
        let start = usize::try_from(span.start).ok()?;
        code.push_str(source.get(copied..start)?);
        code.push_str(&replacement);
        copied = usize::try_from(span.end).ok()?;
    }
    code.push_str(source.get(copied..)?);
    Some(code)
}

#[cfg(test)]
mod tests {
    use crate::code::transform::*;
    use crate::error::Error;
    use crate::module_id::ModuleId;

    fn id() -> ModuleId {
        serde_json::from_str(r#""C:/project/main.ts""#).unwrap()
    }

    #[test]
    fn strips_types_and_rewrites_every_import_form() {
        let source = r#"
            import type { Gone } from "./types";
            import { used } from "./used";
            import "./effect";
            export * from "./all";
            export { named } from "./named";
            export type { Other } from "./other";
            export const lazy = async (name: string): Promise<Gone> => {
                await import(name);
                return used(await import("./lazy"));
            };
        "#;
        let mut seen = Vec::new();
        let mut rewrite = |specifier: &str| {
            seen.push(specifier.to_owned());
            Ok(format!("rewritten:{specifier}"))
        };
        let code = transform(&id(), source, Language::TypeScript, Some(&mut rewrite)).unwrap();
        assert_eq!(seen, ["./used", "./effect", "./all", "./named", "./lazy"]);
        for specifier in &seen {
            assert!(
                code.contains(&format!("\"rewritten:{specifier}\"")),
                "{code}"
            );
        }
        assert!(code.contains("import(name)"), "{code}");
        assert!(!code.contains("Gone") && !code.contains("./types") && !code.contains("string"));
    }

    #[test]
    fn stripping_alone_keeps_specifiers_and_runes() {
        let source = "import { a } from \"./a\"; export let count: number = $state(a);";
        let code = transform(&id(), source, Language::TypeScript, None).unwrap();
        assert!(
            code.contains("\"./a\"") && code.contains("$state(a)"),
            "{code}"
        );
    }

    #[test]
    fn javascript_keeps_its_text_and_accept_dependencies_are_rewritten() {
        let source = "import a from \"./a\";\n\n  import.meta.hot?.accept('./a', a);\n";
        let mut rewrite = |specifier: &str| Ok(format!("id:{specifier}"));
        let code = transform(&id(), source, Language::JavaScript, Some(&mut rewrite)).unwrap();
        assert_eq!(
            code,
            "import a from \"id:./a\";\n\n  import.meta.hot?.accept(\"id:./a\", a);\n"
        );
    }

    #[test]
    fn syntax_errors_and_failed_rewrites_are_errors() {
        assert!(transform(&id(), "const =", Language::TypeScript, None).is_err());
        let mut rewrite = |_: &str| Err(Error::Compile("no".to_owned()));
        let source = "import \"./a\";";
        assert!(transform(&id(), source, Language::JavaScript, Some(&mut rewrite)).is_err());
    }
}
