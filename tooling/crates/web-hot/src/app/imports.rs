//! What a module imports, by when it runs: the order of the styles in a page follows from it.

use std::collections::BTreeSet;

use hot_core::{rewrite_imports, ModuleId};
use serde::Serialize;

use crate::app::is_module;
use crate::error::Result;

/// Stands for the specifier whose number follows, where a module names one.
const PLACE: &str = "web-hot-import-";
const COMMENT: (&str, &str) = ("/*", "*/");

/// The modules another one names.
#[derive(Debug, Default, PartialEq, Eq, Serialize)]
pub(super) struct Imports {
    /// Those that run before it, in this order.
    pub(super) imports: Vec<String>,
    /// Those of `import()`, which run when the code asks.
    pub(super) loads: BTreeSet<String>,
}

/// The code before a literal, without the space and the comments between the two.
fn before_blank(code: &str) -> &str {
    let mut before = code.trim_end();
    while let Some(comment) = before.strip_suffix(COMMENT.1) {
        let start = comment.rfind(COMMENT.0).unwrap_or_default();
        before = comment.get(..start).unwrap_or_default().trim_end();
    }
    before
}

impl Imports {
    /// Reads the imports of a module whose specifiers are ids.
    pub(super) fn read(module: &ModuleId, code: &str) -> Result<Self> {
        let mut specifiers = Vec::new();
        let marked = rewrite_imports(module, code, |specifier| {
            specifiers.push(specifier.to_owned());
            Ok(format!("{PLACE}{}", specifiers.len() - 1))
        })?;
        let mut found = Self::default();
        for (i_specifier, specifier) in specifiers.into_iter().enumerate() {
            let place = marked.find(&format!("\"{PLACE}{i_specifier}\""));
            let Some(before) = place.and_then(|place| marked.get(..place)) else {
                continue;
            };
            if !is_module(&specifier) {
                continue;
            }
            // The parser says where a specifier is, and only the word before it what it is for
            let before = before_blank(before);
            let is_static = before.ends_with("import") || before.ends_with("from");
            let is_called = before
                .strip_suffix('(')
                .is_some_and(|callee| before_blank(callee).ends_with("import"));
            if is_static {
                found.imports.push(specifier);
            } else if is_called {
                found.loads.insert(specifier);
            }
        }
        Ok(found)
    }
}

#[cfg(test)]
mod tests {
    use crate::app::imports::Imports;
    use crate::app::module_id;

    #[test]
    fn imports_are_told_apart_by_when_they_run() {
        let code = "import \"C:/a.css\";import b from\"C:/b.js\";\n\
                    const later = () => import(/* a chunk */ \"C:/c.js\");\n\
                    export * from \"C:/d.js\";\nimport.meta.hot.accept(\"C:/b.js\", () => {});\n\
                    import.meta.hot.accept([\"C:/a.css\", \"C:/d.js\"], () => {});\n\
                    import sheet from \"C:/e.css\" with { type: \"css\" };";
        let found = Imports::read(&module_id("C:/m.js").unwrap(), code).unwrap();
        assert_eq!(
            found.imports,
            ["C:/a.css", "C:/b.js", "C:/d.js", "C:/e.css?type=css"]
        );
        assert_eq!(found.loads.into_iter().collect::<Vec<_>>(), ["C:/c.js"]);
    }
}
