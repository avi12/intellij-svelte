//! CSS modules: class names scoped to their file, exported by the names they were written as.

use std::collections::BTreeMap;
use std::fmt::Write;

use lightningcss::css_modules::{Config, CssModuleExport, CssModuleReference};
use lightningcss::stylesheet::{ParserOptions, PrinterOptions, StyleSheet};

use crate::error::{Error, Result};
use crate::serve::assets::css::{Sheet, Style};

/// Where the server answers with [`browser/css-module.js`].
pub(crate) const CSS_MODULE_PATH: &str = "/@web-hot/css-module.js";

/// What marks the file name of a CSS module, before its extension.
const MARK: &str = ".module";

/// The extensions of the stylesheet languages, as Vite lists them. Only these make a CSS module:
/// `three.module.js` is a script.
const STYLESHEETS: [&str; 9] = [
    "css", "less", "sass", "scss", "styl", "stylus", "pcss", "postcss", "sss",
];

/// Whether a file is a stylesheet by its name.
pub(crate) fn is_stylesheet(file: &str) -> bool {
    file.rsplit_once('.')
        .is_some_and(|(_, extension)| STYLESHEETS.contains(&extension))
}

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

/// The rules of a CSS module with its names scoped, and what each name became.
pub(crate) struct Scoped {
    rules: String,
    /// The expression of the class names each name stands for, sorted, so the same file always
    /// makes the same module.
    names: BTreeMap<String, String>,
    /// The imports the expressions need.
    imports: String,
}

impl Scoped {
    /// What the project's own build made of the names.
    pub(crate) fn by_project(rules: String, names: BTreeMap<String, String>) -> Self {
        let quoted = |value: &String| serde_json::Value::from(value.as_str()).to_string();
        let names = names
            .into_iter()
            .map(|(name, value)| (name, quoted(&value)))
            .collect();
        Self {
            rules,
            names,
            imports: String::new(),
        }
    }

    /// The names scoped here, for a project without a Vite to do it. As in Vite, grid and container
    /// names are the page's. Names of counter styles and view transitions are not, as they should be:
    /// `custom_idents: false` would also leave the uses of a scoped `@keyframes` as they were written.
    pub(crate) fn by_server(id: &str, rules: &str, style: Style<'_>) -> Result<Self> {
        let failed = |reason: String| Error::Module(format!("{id}: {reason}"));
        let options = ParserOptions {
            filename: id.to_owned(),
            css_modules: Some(Config {
                grid: false,
                container: false,
                ..Config::default()
            }),
            ..ParserOptions::default()
        };
        let parsed =
            StyleSheet::parse(rules, options).map_err(|error| failed(error.to_string()))?;
        let printed = parsed
            .to_css(PrinterOptions::default())
            .map_err(|error| failed(error.to_string()))?;
        let mut composed = Composed::default();
        let names = printed
            .exports
            .unwrap_or_default()
            .into_iter()
            .map(|(name, export)| Ok((name, composed.value(&export, style)?)))
            .collect::<Result<_>>()?;
        Ok(Self {
            rules: printed.code,
            names,
            imports: composed.imports()?,
        })
    }
}

/// A module that puts the scoped stylesheet in the page and exports its names. It takes its own
/// updates, so a changed rule restyles the page while every component keeps what it holds.
pub(crate) fn css_module(id: &str, sheet: Sheet, scoped: Scoped) -> Result<String> {
    let Scoped {
        rules,
        names,
        imports,
    } = scoped;
    let mut getters = Vec::new();
    let mut named = String::new();
    let mut assigned = String::new();
    for (i_export, (name, value)) in names.iter().enumerate() {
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
    let sheet = sheet.with_rules(rules);
    let sheet_imports = sheet.imports()?;
    let put = sheet.put(id)?;
    let getters = getters.join(", ");
    Ok(format!(
        "{sheet_imports}\n{imports}import {{ cssModule }} from \"{CSS_MODULE_PATH}\";
import {{ createSubscriber }} from \"svelte/reactivity\";
{put}const names = {{ {getters} }};
{named}const bind = next => {{ {assigned}}};
export default cssModule({{ hot: import.meta.hot, createSubscriber, names, bind }});
import.meta.hot.accept();
"
    ))
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use crate::serve::assets::css::Style;
    use crate::serve::assets::css_module::Scoped;

    #[test]
    fn grid_and_container_names_are_the_pages() {
        let style = Style {
            origin: "",
            folder: Path::new("/p"),
            aliases: &[],
        };
        let rules = ".a{container-name:card;grid-area:side;\
                     animation-name:spin}@keyframes spin{to{rotate:1turn}}";
        let scoped = Scoped::by_server("/p/a.module.css", rules, style).unwrap();
        let names: Vec<&String> = scoped.names.keys().collect();
        assert_eq!(names, ["a", "spin"], "{}", scoped.rules);
        for global in ["card", "side"] {
            assert!(
                !scoped.rules.contains(&format!("_{global}")),
                "{}",
                scoped.rules
            );
        }
    }
}
