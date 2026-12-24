//! TypeScript stripping and import rewriting with oxc.

use oxc::allocator::Allocator;
use oxc::ast_visit::VisitMut;
use oxc::codegen::{Codegen, CodegenOptions};
use oxc::parser::Parser;
use oxc::semantic::SemanticBuilder;
use oxc::span::{SourceType, Span};
use oxc::transformer::{TransformOptions, Transformer};
use oxc::transformer_plugins::ReplaceGlobalDefines;

use crate::code::transform::rewrite::Rewriter;
use crate::config::Defines;
use crate::error::{Error, Result};
use crate::module_id::ModuleId;

pub(crate) mod function_format;
pub(crate) mod interop;
pub(crate) mod live;
pub(crate) mod lower;
mod rewrite;

/// The language of the text being transformed.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Language {
    TypeScript,
    /// `TypeScript` with JSX.
    Tsx,
    JavaScript,
    /// `JavaScript` for a server that answers JSON as a module of it.
    JavaScriptByUrl,
}

impl Language {
    pub(crate) fn source_type(self) -> SourceType {
        match self {
            Self::TypeScript => SourceType::ts(),
            Self::Tsx => SourceType::tsx(),
            Self::JavaScript | Self::JavaScriptByUrl => SourceType::mjs(),
        }
    }
}

/// Gives the replacement of an import specifier.
pub(crate) type Rewrite<'r> = dyn FnMut(&str) -> Result<String> + 'r;

/// Returns `source` as JavaScript, with every static specifier, every literal dynamic one and
/// every dependency of `import.meta.hot.accept` passed through `rewrite` when there is one.
/// An import with `type: "text"` asks for the specifier's `?text`, without the attribute, and a
/// hashbang is left out of what is served.
/// `JavaScript` keeps its text but for those edits, so its source map still holds; `TypeScript`
/// is printed again, with a source map when it is served, and so is `JavaScript` that `defines`
/// changed or that has syntax the engine they name lacks. The text is parsed once.
pub(crate) fn transform(
    id: &ModuleId,
    source: &str,
    language: Language,
    defines: &Defines,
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
    let is_typescript = matches!(language, Language::TypeScript | Language::Tsx);
    let mut is_defined = false;
    let lowering = defines.lowering();
    let is_lowered = lowering.applies(&program);
    let needs_scoping = is_typescript || is_lowered || defines.config().is_some();
    if needs_scoping {
        let mut scoping = SemanticBuilder::new()
            .with_excess_capacity(2.0)
            // Without it a member that is a text gets a name to be read back by, as a number does
            .with_enum_eval(is_typescript)
            .build(&program)
            .semantic
            .into_scoping();
        let is_transformed = is_typescript || is_lowered;
        if is_transformed {
            let mut options = TransformOptions::default();
            let settings = defines.typescript();
            options
                .jsx
                .import_source
                .clone_from(&settings.jsx_import_source);
            options.typescript.only_remove_type_imports = settings.is_verbatim;
            lowering.apply(&mut options);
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
            scoping = transformed.scoping;
        }
        if let Some(config) = defines.config() {
            is_defined = ReplaceGlobalDefines::new(&allocator, config.clone())
                .build(scoping, &mut program)
                .changed;
        }
    }
    let is_served = rewrite.is_some();
    let mut edits = Vec::new();
    if let Some(rewrite) = rewrite {
        let mut rewriter = Rewriter {
            allocator: &allocator,
            rewrite,
            edits: Vec::new(),
            is_dropping_json_type: language == Language::JavaScriptByUrl,
            failure: None,
        };
        rewriter.visit_program(&mut program);
        if let Some(error) = rewriter.failure {
            return Err(error);
        }
        edits = rewriter.edits;
        // The code is served with more before it, or as a function's body: no first line of a file
        if let Some(hashbang) = program.hashbang.take() {
            edits.push((hashbang.span, String::new()));
        }
    }
    let is_source_unchanged = !is_typescript && !is_lowered && !is_defined;
    if is_source_unchanged {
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
    let code = lower::with_helpers(printed.code);
    Ok(match printed.map {
        Some(map) => format!("{code}\n//# sourceMappingURL={}", map.to_data_url()),
        None => code,
    })
}

/// A literal to replace, and the quoted text that replaces it.
pub(crate) type Edit = (Span, String);

/// Puts edits in the order of the text. One that only inserts comes before one that starts at the
/// same place; two that insert at one place keep their order.
pub(crate) fn sort(edits: &mut [Edit]) {
    edits.sort_by_key(|(span, _)| (span.start, span.end));
}

/// `source` with every edit made.
pub(crate) fn splice(source: &str, mut edits: Vec<Edit>) -> Option<String> {
    sort(&mut edits);
    let whole = Span::new(0, u32::try_from(source.len()).ok()?);
    splice_within(source, whole, &edits)
}

/// The part of `source` at `span`, with the edits made that lie in it. `edits` are sorted.
pub(crate) fn splice_within(source: &str, span: Span, edits: &[Edit]) -> Option<String> {
    let mut copied = usize::try_from(span.start).ok()?;
    let end = usize::try_from(span.end).ok()?;
    let mut code = String::with_capacity(end.saturating_sub(copied));
    let first = edits.partition_point(|(edited, _)| edited.start < span.start);
    let within = edits.get(first..)?.iter();
    for (edited, replacement) in within.take_while(|(edited, _)| edited.end <= span.end) {
        code.push_str(source.get(copied..usize::try_from(edited.start).ok()?)?);
        code.push_str(replacement);
        copied = usize::try_from(edited.end).ok()?;
    }
    code.push_str(source.get(copied..end)?);
    Some(code)
}

#[cfg(test)]
mod tests {
    use crate::code::transform::*;
    use crate::config::Define;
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
        let code = transform(
            &id(),
            source,
            Language::TypeScript,
            &Defines::default(),
            Some(&mut rewrite),
        )
        .unwrap();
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
        let code = transform(
            &id(),
            source,
            Language::TypeScript,
            &Defines::default(),
            None,
        )
        .unwrap();
        assert!(
            code.contains("\"./a\"") && code.contains("$state(a)"),
            "{code}"
        );
    }

    #[test]
    fn javascript_keeps_its_text_and_accept_dependencies_are_rewritten() {
        let source = "import a from \"./a\";\n\n  import.meta.hot?.accept('./a', a);\n";
        let mut rewrite = |specifier: &str| Ok(format!("id:{specifier}"));
        let code = transform(
            &id(),
            source,
            Language::JavaScript,
            &Defines::default(),
            Some(&mut rewrite),
        )
        .unwrap();
        assert_eq!(
            code,
            "import a from \"id:./a\";\n\n  import.meta.hot?.accept(\"id:./a\", a);\n"
        );
    }

    #[test]
    fn javascript_by_url_drops_the_whole_json_clause() {
        let source = r#"
            import english from "./a.json" with { type: "json" };
            export { default as b } from './b.json' with { type: 'json' };
            export * from "./c.json" with { type: "json" };
            export const lazy = async (name: string): Promise<unknown> => [
                english,
                sheet,
                await import("./d.json", { with: { type: "json" } }),
                await import(name, { with: { type: "json" } }),
            ];
            import sheet from "./e.css" with { type: "css" };
        "#;
        let mut keep = |specifier: &str| Ok(specifier.to_owned());
        let defines = Defines::default();
        // As a page is served: the TypeScript is printed first, then its specifiers become URLs
        let printed = transform(
            &id(),
            source,
            Language::TypeScript,
            &defines,
            Some(&mut keep),
        )
        .unwrap();
        let printed = printed.split("//# sourceMappingURL").next().unwrap();
        for input in [
            printed,
            &source
                .replace(": string", "")
                .replace(": Promise<unknown>", ""),
        ] {
            let code = transform(
                &id(),
                input,
                Language::JavaScriptByUrl,
                &defines,
                Some(&mut keep),
            )
            .unwrap();
            let allocator = Allocator::default();
            let parsed = Parser::new(&allocator, &code, SourceType::mjs()).parse();
            assert!(parsed.diagnostics.is_empty(), "{code}");
            assert_eq!(
                code.matches("with").count(),
                1,
                "only the css one stays: {code}"
            );
            assert!(
                !code.contains("json\" }") && !code.contains("'json'"),
                "{code}"
            );
            assert!(
                code.contains("import(\"./d.json\")") && code.contains("import(name)"),
                "{code}"
            );
        }
    }

    #[test]
    fn text_is_a_module_of_its_own_and_a_hashbang_is_no_first_line() {
        let source = r#"#!/usr/bin/env node
import note from "./a.txt" with { type: "text" };
export { default as b } from './b.sql?v=1' with { type: 'text', };
export const lazy = async (name) => [
    await import("./c.html", { with: { type: "text" } }),
    await import(name, { with: { type: "text" } }),
    note,
    data,
];
import data from "./d.json" with { type: "json" };
"#;
        for language in [
            Language::JavaScript,
            Language::JavaScriptByUrl,
            Language::TypeScript,
        ] {
            let mut keep = |specifier: &str| Ok(specifier.to_owned());
            let defines = Defines::default();
            let code = transform(&id(), source, language, &defines, Some(&mut keep)).unwrap();
            assert!(!code.contains("#!"), "{code}");
            assert!(code.contains("from \"./a.txt?text\";"), "{code}");
            assert!(code.contains("from \"./b.sql?v=1&text\";"), "{code}");
            assert!(code.contains("import(\"./c.html?text\")"), "{code}");
            // What a computed specifier names is the host's to ask for
            assert!(
                code.contains("import(name, { with: { type: \"text\" } })"),
                "{code}"
            );
            let is_json_kept = code.contains("\"./d.json\" with");
            assert_eq!(
                is_json_kept,
                language != Language::JavaScriptByUrl,
                "{code}"
            );
        }
    }

    #[test]
    fn an_enum_of_texts_holds_its_members_alone() {
        let source = "export enum Level { High = \"high\", Low = 1, Same = Low + 1 }";
        let language = Language::TypeScript;
        let code = transform(&id(), source, language, &Defines::default(), None).unwrap();
        assert!(code.contains("Level[\"High\"] = \"high\";"), "{code}");
        assert!(
            code.contains("Level[Level[\"Low\"] = 1] = \"Low\";"),
            "{code}"
        );
        assert!(
            code.contains("Level[Level[\"Same\"] = 2] = \"Same\";"),
            "{code}"
        );
    }

    #[test]
    fn syntax_errors_and_failed_rewrites_are_errors() {
        assert!(transform(
            &id(),
            "const =",
            Language::TypeScript,
            &Defines::default(),
            None
        )
        .is_err());
        let mut rewrite = |_: &str| Err(Error::Compile("no".to_owned()));
        let source = "import \"./a\";";
        assert!(transform(
            &id(),
            source,
            Language::JavaScript,
            &Defines::default(),
            Some(&mut rewrite)
        )
        .is_err());
    }

    #[test]
    fn defines_replace_globals_in_both_languages_but_not_shadowed_names() {
        let pairs: [Define; 2] = [
            ("__VERSION__".to_owned(), "\"1.2\"".to_owned()),
            ("import.meta.env.FLAG".to_owned(), "true".to_owned()),
        ];
        let defines = Defines::new(&pairs).unwrap();
        let source = "const a: string = __VERSION__; const f = import.meta.env.FLAG;
                      function g(__VERSION__) { return __VERSION__; }";
        for language in [Language::TypeScript, Language::JavaScript] {
            let is_typed = language == Language::TypeScript;
            let source = if is_typed {
                source.to_owned()
            } else {
                source.replace(": string", "")
            };
            let code = transform(&id(), &source, language, &defines, None).unwrap();
            assert!(code.contains("const a = \"1.2\""), "{code}");
            assert!(code.contains("const f = true"), "{code}");
            assert!(code.contains("return __VERSION__"), "{code}");
        }
        let untouched = "const b = other;";
        let code = transform(&id(), untouched, Language::JavaScript, &defines, None).unwrap();
        assert_eq!(code, untouched);
    }

    #[test]
    fn a_define_that_is_no_expression_is_refused() {
        let pairs: [Define; 1] = [("A".to_owned(), "1 +".to_owned())];
        assert!(Defines::new(&pairs).is_err());
    }
}
