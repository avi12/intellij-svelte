//! CSS modules: class names scoped to their file, exported by the names they were written as.

use std::collections::BTreeMap;
use std::fmt::Write;

use lightningcss::css_modules::{Config, CssModuleExport, CssModuleReference};
use lightningcss::stylesheet::{ParserOptions, PrinterOptions, StyleSheet};

use crate::error::{Error, Result};
use crate::serve::assets::{sheet, Style};

/// Where the server answers with [`browser/css-module.js`].
pub(crate) const CSS_MODULE_PATH: &str = "/@web-hot/css-module.js";

/// What marks the file name of a CSS module, before its extension.
const MARK: &str = ".module";

/// The extensions of the stylesheet languages, as Vite lists them. Only these make a CSS module:
/// `three.module.js` is a script.
const STYLESHEETS: [&str; 9] = [
    "css", "less", "sass", "scss", "styl", "stylus", "pcss", "postcss", "sss",
];

pub(crate) fn is_css_module(file: &str) -> bool {
    let name = file.rsplit('/').next().unwrap_or(file);
    name.rsplit_once('.')
        .is_some_and(|(stem, extension)| STYLESHEETS.contains(&extension) && stem.ends_with(MARK))
}

/// The files composed from, each imported once.
#[derive(Default)]
struct Composed(Vec<String>);

impl Composed {
    /// The place of the import of `target`, which CSS reads as a neighbour unless it is a package.
    fn place(&mut self, target: &str, style: Style<'_>) -> usize {
        let is_bare = !target.starts_with(['.', '/']);
        let is_neighbour = is_bare && style.folder.join(target).is_file();
        let prefix = if is_neighbour { "./" } else { "" };
        let specifier = format!("{prefix}{target}");
        let found = self.0.iter().position(|known| *known == specifier);
        found.unwrap_or_else(|| {
            self.0.push(specifier);
            self.0.len() - 1
        })
    }

    /// The expression of one export's class names.
    fn value(&mut self, export: &CssModuleExport, style: Style<'_>) -> Result<String> {
        let mut parts = vec![serde_json::to_string(&export.name)?];
        for reference in &export.composes {
            parts.push(match reference {
                CssModuleReference::Local { name } | CssModuleReference::Global { name } => {
                    serde_json::to_string(name)?
                }
                CssModuleReference::Dependency { name, specifier } => {
                    let place = self.place(specifier, style);
                    format!("composed{place}[{}]", serde_json::to_string(name)?)
                }
            });
        }
        Ok(parts.join(" + \" \" + "))
    }

    fn imports(&self) -> Result<String> {
        let mut imports = String::new();
        for (i_composed, specifier) in self.0.iter().enumerate() {
            let quoted = serde_json::to_string(specifier)?;
            // Writing to a string cannot fail
            let _ = writeln!(imports, "import composed{i_composed} from {quoted};");
        }
        Ok(imports)
    }
}

/// A module that puts the scoped stylesheet in the page and exports its names. It takes its own
/// updates, so a changed rule restyles the page while every component keeps what it holds.
pub(crate) fn css_module(id: &str, css: &str, style: Style<'_>) -> Result<String> {
    let failed = |reason: String| Error::Module(format!("{id}: {reason}"));
    let options = ParserOptions {
        filename: id.to_owned(),
        css_modules: Some(Config::default()),
        ..ParserOptions::default()
    };
    let parsed = StyleSheet::parse(css, options).map_err(|error| failed(error.to_string()))?;
    let printed = parsed
        .to_css(PrinterOptions::default())
        .map_err(|error| failed(error.to_string()))?;
    // Sorted, so the same file always makes the same module
    let exports: BTreeMap<_, _> = printed.exports.unwrap_or_default().into_iter().collect();
    let mut composed = Composed::default();
    let mut getters = Vec::new();
    let mut named = String::new();
    let mut assigned = String::new();
    for (i_export, (name, export)) in exports.iter().enumerate() {
        let value = composed.value(export, style)?;
        let name = serde_json::to_string(name)?;
        getters.push(format!("get {name}() {{ return {value}; }}"));
        // The module's default export is the object of all names, a class of that name included
        let is_default = name == "\"default\"";
        if is_default {
            continue;
        }
        // Writing to a string cannot fail
        let _ = write!(assigned, "name{i_export} = next[{name}]; ");
        let _ = writeln!(
            named,
            "let name{i_export};\nexport {{ name{i_export} as {name} }};"
        );
    }
    let (sheet_imports, put) = sheet(id, &printed.code, style)?;
    let composed = composed.imports()?;
    let getters = getters.join(", ");
    Ok(format!(
        "{sheet_imports}{composed}import {{ cssModule }} from \"{CSS_MODULE_PATH}\";
import {{ createSubscriber }} from \"svelte/reactivity\";
{put}const names = {{ {getters} }};
{named}const bind = next => {{ {assigned}}};
export default cssModule({{ hot: import.meta.hot, createSubscriber, names, bind }});
import.meta.hot.accept();
"
    ))
}
