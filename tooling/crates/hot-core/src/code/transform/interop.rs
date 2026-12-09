//! Imports of a `CommonJS` module that a bundler gave nothing but its `module.exports`, as its
//! default export: each name is read from that object, as Vite binds them.

use std::collections::HashSet;
use std::fmt::Write;

use oxc::allocator::Allocator;
use oxc::ast::ast::{
    Expression, ImportDeclaration, ImportDeclarationSpecifier, ImportExpression, Statement,
};
use oxc::ast_visit::{walk, Visit};
use oxc::parser::Parser;
use oxc::span::{GetSpan, SourceType, Span};

use crate::code::transform::{splice, Edit};
use crate::error::{Error, Result};
use crate::module_id::ModuleId;

/// Whether a dependency's file is `CommonJS`: a script that has no `import` or `export`.
pub(crate) fn is_commonjs(file: &std::path::Path, code: &str) -> bool {
    match file.extension().and_then(|extension| extension.to_str()) {
        Some("cjs") => true,
        Some("js") => {
            let allocator = Allocator::default();
            let parsed = Parser::new(&allocator, code, SourceType::unambiguous()).parse();
            !parsed.module_record.has_module_syntax
        }
        _ => false,
    }
}

/// The local name of the `module.exports` of the `n`th bound statement.
const EXPORTS: &str = "__webHotCjs";

/// The default import of a module a transpiler marked is its `default` export.
fn default_of(exports: &str) -> String {
    format!("({exports}?.__esModule ? {exports}.default : {exports})")
}

fn quoted(text: &str) -> String {
    serde_json::Value::from(text).to_string()
}

struct Binder<'a, F, N> {
    is_commonjs: F,
    /// What a `CommonJS` module exports by name, asked only for `export * from` one.
    names_of: N,
    /// The names the module exports already, which `export *` yields to.
    exported: HashSet<String>,
    source: &'a str,
    edits: Vec<Edit>,
    count: u32,
}

impl<F: Fn(&str) -> bool, N: Fn(&str) -> Vec<String>> Binder<'_, F, N> {
    /// The statement that loads `specifier`, and the name its exports have.
    fn load(&mut self, specifier: &str) -> (String, String) {
        let exports = format!("{EXPORTS}{}", self.count);
        self.count += 1;
        let load = format!("import {exports} from {};", quoted(specifier));
        (load, exports)
    }

    /// Replaces the text of `span`, keeping as many lines, so source maps still hold.
    fn replace(&mut self, span: Span, mut text: String) {
        let lines = usize::try_from(span.start)
            .ok()
            .zip(usize::try_from(span.end).ok())
            .and_then(|(start, end)| self.source.get(start..end))
            .map_or(0, |old| old.matches('\n').count());
        text.extend(std::iter::repeat_n('\n', lines));
        self.edits.push((span, text));
    }

    fn import(&mut self, declaration: &ImportDeclaration<'_>) {
        let (Some(specifier), Some(specifiers)) = (
            declaration.source.value.as_str(),
            declaration.specifiers.as_ref(),
        ) else {
            return;
        };
        let is_bound = !specifiers.is_empty() && (self.is_commonjs)(specifier);
        if !is_bound {
            return;
        }
        let (load, exports) = self.load(specifier);
        let bindings: Vec<String> = specifiers
            .iter()
            .map(|found| match found {
                ImportDeclarationSpecifier::ImportSpecifier(named) => {
                    let imported = named.imported.name();
                    let is_default = imported == "default";
                    let value = if is_default {
                        default_of(&exports)
                    } else {
                        format!("{exports}[{}]", quoted(&imported))
                    };
                    format!("{} = {value}", named.local.name)
                }
                ImportDeclarationSpecifier::ImportDefaultSpecifier(default) => {
                    format!("{} = {}", default.local.name, default_of(&exports))
                }
                ImportDeclarationSpecifier::ImportNamespaceSpecifier(namespace) => format!(
                    "{} = {{ ...{exports}, default: {} }}",
                    namespace.local.name,
                    default_of(&exports)
                ),
            })
            .collect();
        let text = format!("{load}const {};", bindings.join(", "));
        self.replace(declaration.span, text);
    }

    /// `export { a as b } from` and `export * as c from`: pairs of what is read and what it is
    /// exported as, `None` being the module itself.
    fn reexport(&mut self, span: Span, specifier: &str, names: &[(Option<String>, String)]) {
        let is_bound = !names.is_empty() && (self.is_commonjs)(specifier);
        if !is_bound {
            return;
        }
        let (mut text, exports) = self.load(specifier);
        for (i_name, (read, exported)) in names.iter().enumerate() {
            let value = match read.as_deref() {
                None => exports.clone(),
                Some("default") => default_of(&exports),
                Some(name) => format!("{exports}[{}]", quoted(name)),
            };
            let local = format!("{exports}_{i_name}");
            let exported = quoted(exported);
            // Writing to a string cannot fail
            let _ = write!(
                text,
                "const {local} = {value};export {{ {local} as {exported} }};"
            );
        }
        self.replace(span, text);
    }

    /// `export * from`, which a module that exports only its default gives nothing to.
    fn export_all(&mut self, span: Span, specifier: &str) {
        if !(self.is_commonjs)(specifier) {
            return;
        }
        let names: Vec<_> = (self.names_of)(specifier)
            .into_iter()
            .filter(|name| name != "default" && self.exported.insert(name.clone()))
            .map(|name| (Some(name.clone()), name))
            .collect();
        self.reexport(span, specifier, &names);
    }

    fn statement(&mut self, statement: &Statement<'_>) {
        match statement {
            Statement::ImportDeclaration(declaration) => self.import(declaration),
            Statement::ExportFromDeclaration(declaration) => {
                let Some(specifier) = declaration.source.value.as_str() else {
                    return;
                };
                let names: Vec<_> = declaration
                    .specifiers
                    .iter()
                    .map(|found| {
                        let read = found.local.name().to_string();
                        (Some(read), found.exported.name().to_string())
                    })
                    .collect();
                self.reexport(statement.span(), specifier, &names);
            }
            Statement::ExportAllDeclaration(declaration) => {
                let found = (&declaration.exported, declaration.source.value.as_str());
                match found {
                    (Some(exported), Some(specifier)) => {
                        let names = [(None, exported.name().to_string())];
                        self.reexport(statement.span(), specifier, &names);
                    }
                    (None, Some(specifier)) => self.export_all(statement.span(), specifier),
                    _ => {}
                }
            }
            _ => {}
        }
    }
}

impl<'a, F: Fn(&str) -> bool, N: Fn(&str) -> Vec<String>> Visit<'a> for Binder<'_, F, N> {
    fn visit_import_expression(&mut self, expression: &ImportExpression<'a>) {
        walk::walk_import_expression(self, expression);
        let Expression::StringLiteral(source) = &expression.source else {
            return;
        };
        let specifier = source.value.as_str();
        let Some(specifier) = specifier.filter(|found| (self.is_commonjs)(found)) else {
            return;
        };
        let load = quoted(specifier);
        let default = default_of("exports");
        let text = format!(
            "import({load}).then(({{ default: exports }}) => ({{ ...exports, default: {default} }}))"
        );
        self.replace(expression.span, text);
    }
}

/// Rewrites every import of a specifier `is_commonjs` names.
pub(crate) fn bind_commonjs(
    id: &ModuleId,
    source: &str,
    is_commonjs: impl Fn(&str) -> bool,
    names_of: impl Fn(&str) -> Vec<String>,
) -> Result<String> {
    let failed = |message: String| Error::Transform {
        id: id.to_string(),
        message,
    };
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, source, SourceType::mjs()).parse();
    if parsed.fatal_error {
        return Err(failed("the served code does not parse".to_owned()));
    }
    let exported = parsed
        .module_record
        .exported_bindings
        .keys()
        .map(ToString::to_string)
        .collect();
    let mut binder = Binder {
        is_commonjs,
        names_of,
        exported,
        source,
        edits: Vec::new(),
        count: 0,
    };
    for statement in &parsed.program.body {
        binder.statement(statement);
    }
    binder.visit_program(&parsed.program);
    splice(source, binder.edits).ok_or_else(|| failed("bad import position".to_owned()))
}

#[cfg(test)]
mod tests {
    use crate::code::transform::interop::bind_commonjs;
    use crate::module_id::ModuleId;

    #[test]
    fn every_import_of_a_common_js_module_reads_its_exports() {
        let id: ModuleId = serde_json::from_str(r#""C:/p/main.js""#).unwrap();
        let source = "import d, { a as b } from \"/cjs\";\nimport * as all from \"/cjs\";\n\
                      export { c } from \"/cjs\";\nimport { e } from \"/esm\";\n\
                      export const lazy = () => import(\"/cjs\");\nimport \"/cjs\";\n";
        let code =
            bind_commonjs(&id, source, |specifier| specifier == "/cjs", |_| Vec::new()).unwrap();
        assert_eq!(code.lines().count(), source.lines().count(), "{code}");
        assert!(code.contains("b = __webHotCjs0[\"a\"]"), "{code}");
        assert!(code.contains("d = (__webHotCjs0?.__esModule"), "{code}");
        assert!(code.contains("all = { ...__webHotCjs1"), "{code}");
        assert!(
            code.contains("export { __webHotCjs2_0 as \"c\" }"),
            "{code}"
        );
        assert!(code.contains("import { e } from \"/esm\";"), "{code}");
        assert!(code.contains("import(\"/cjs\").then("), "{code}");
        assert!(code.contains("import \"/cjs\";"), "{code}");
    }
}
