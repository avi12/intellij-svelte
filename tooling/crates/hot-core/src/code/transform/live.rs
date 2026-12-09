//! Named imports read as properties of the default export at every use, so that a use inside a
//! reactive effect follows a default export that changes.

use std::fmt::Write;

use oxc::allocator::Allocator;
use oxc::ast::ast::{ImportDeclaration, ImportDeclarationSpecifier, Statement};
use oxc::ast::AstKind;
use oxc::parser::Parser;
use oxc::semantic::{Semantic, SemanticBuilder, SymbolId};
use oxc::span::{GetSpan, SourceType, Span};

use crate::code::transform::{splice, Edit};
use crate::error::{Error, Result};
use crate::module_id::ModuleId;

/// The local name of the default export of the `n`th live import.
const LIVE: &str = "__webHotLive";

fn quoted(text: &str) -> String {
    serde_json::Value::from(text).to_string()
}

/// The edits that replace every use of `symbol` with `value`; none when one use cannot be
/// replaced, as an `export { name }` of it cannot.
fn uses(semantic: &Semantic<'_>, symbol: SymbolId, value: &str) -> Option<Vec<Edit>> {
    let nodes = semantic.nodes();
    semantic
        .symbol_references(symbol)
        .map(|reference| {
            let node = reference.node_id();
            let span = nodes.get_node(node).kind().span();
            let text = match nodes.parent_kind(node) {
                AstKind::ExportSpecifier(_) => return None,
                AstKind::ObjectProperty(property) if property.shorthand => {
                    let name = semantic.scoping().symbol_name(symbol);
                    format!("{name}: {value}")
                }
                _ => value.to_owned(),
            };
            Some((span, text))
        })
        .collect()
}

/// The statement that replaces one import, and the edits of the uses of its names.
fn rebind(
    semantic: &Semantic<'_>,
    declaration: &ImportDeclaration<'_>,
    live: &str,
) -> Option<(String, Vec<Edit>)> {
    let specifier = quoted(declaration.source.value.as_str()?);
    let mut kept = Vec::new();
    let mut edits = Vec::new();
    let mut others = String::new();
    for found in declaration.specifiers.as_ref()? {
        match found {
            ImportDeclarationSpecifier::ImportSpecifier(named) => {
                let imported = named.imported.name();
                let value = format!("{live}[{}]", quoted(&imported));
                match uses(semantic, named.local.symbol_id(), &value) {
                    Some(found) => edits.extend(found),
                    None => kept.push(format!("{} as {}", quoted(&imported), named.local.name)),
                }
            }
            // Writing to a string cannot fail
            ImportDeclarationSpecifier::ImportDefaultSpecifier(default) => {
                let _ = write!(others, "import {} from {specifier};", default.local.name);
            }
            ImportDeclarationSpecifier::ImportNamespaceSpecifier(namespace) => {
                let _ = write!(
                    others,
                    "import * as {} from {specifier};",
                    namespace.local.name
                );
            }
        }
    }
    if edits.is_empty() {
        return None;
    }
    let mut statement = format!("import {live} from {specifier};{others}");
    if !kept.is_empty() {
        let _ = write!(
            statement,
            "import {{ {} }} from {specifier};",
            kept.join(", ")
        );
    }
    Some((statement, edits))
}

/// Rewrites the named imports of every specifier `is_live` names.
pub(crate) fn bind_live(
    id: &ModuleId,
    source: &str,
    is_live: impl Fn(&str) -> bool,
) -> Result<String> {
    let failed = |message: &str| Error::Transform {
        id: id.to_string(),
        message: message.to_owned(),
    };
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, source, SourceType::mjs()).parse();
    if parsed.fatal_error {
        return Err(failed("the served code does not parse"));
    }
    let semantic = SemanticBuilder::new()
        .with_build_nodes(true)
        .build(&parsed.program)
        .semantic;
    let mut edits: Vec<(Span, String)> = Vec::new();
    for (i_statement, statement) in parsed.program.body.iter().enumerate() {
        let Statement::ImportDeclaration(declaration) = statement else {
            continue;
        };
        let is_wanted = declaration.source.value.as_str().is_some_and(&is_live);
        if !is_wanted {
            continue;
        }
        let live = format!("{LIVE}{i_statement}");
        if let Some((statement, uses)) = rebind(&semantic, declaration, &live) {
            edits.push((declaration.span, statement));
            edits.extend(uses);
        }
    }
    splice(source, edits).ok_or_else(|| failed("bad import position"))
}

#[cfg(test)]
mod tests {
    use crate::code::transform::live::bind_live;
    use crate::module_id::ModuleId;

    #[test]
    fn every_use_of_a_live_name_reads_the_default_export() {
        let id: ModuleId = serde_json::from_str(r#""C:/p/main.js""#).unwrap();
        let source = "import d, { a as b, c } from \"/live\";\nimport { e } from \"/other\";\n\
                      export { c };\nconst f = (b) => b;\nuse(b, { b }, e, c);\n";
        let code = bind_live(&id, source, |specifier| specifier == "/live").unwrap();
        assert!(
            code.contains("import __webHotLive0 from \"/live\";import d from \"/live\";"),
            "{code}"
        );
        assert!(
            code.contains("import { \"c\" as c } from \"/live\";"),
            "{code}"
        );
        assert!(code.contains("const f = (b) => b;"), "{code}");
        assert!(
            code.contains("use(__webHotLive0[\"a\"], { b: __webHotLive0[\"a\"] }, e, c);"),
            "{code}"
        );
    }
}
