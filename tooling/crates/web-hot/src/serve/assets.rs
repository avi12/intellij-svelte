//! The modules this server writes itself: stylesheets, JSON, and files imported for their URL.

use std::path::Path;

use crate::error::Result;
use crate::urls::{encode, slashed, FILES};

pub(crate) mod css_module;

const URL_FUNCTION: &str = "url(";
const IMPORT_RULE: &str = "@import";
/// URL beginnings that already name their target.
const ABSOLUTE: [&str; 6] = ["data:", "http:", "https:", "blob:", "#", "//"];

/// Where a stylesheet is, and where the server is: a style element's URLs would otherwise be read
/// from the page's own address, which for a web view is not the server.
#[derive(Clone, Copy)]
pub(crate) struct Style<'a> {
    pub(crate) origin: &'a str,
    pub(crate) folder: &'a Path,
}

impl Style<'_> {
    fn absolute(self, target: &str) -> Option<String> {
        let is_absolute = ABSOLUTE.iter().any(|start| target.starts_with(start));
        let is_left_alone = is_absolute || target.is_empty();
        if is_left_alone {
            return None;
        }
        // `/a.png` is a public file; anything else is a neighbour of the stylesheet
        if let Some(public) = target.strip_prefix('/') {
            return Some(format!("{}/{public}", self.origin));
        }
        // A query or fragment, as a font's `?hash` or `#iefix`, is no part of the file's name
        let end = target.find(['?', '#']).unwrap_or(target.len());
        let (path, suffix) = target.split_at(end);
        let file = self.folder.join(path.trim_start_matches("./"));
        let file = encode(&slashed(&file));
        Some(format!("{}{FILES}{file}{suffix}", self.origin))
    }

    /// The CSS with every `url()` made absolute.
    pub(crate) fn rewrite_urls(self, css: &str) -> String {
        let mut parts = css.split(URL_FUNCTION);
        let mut written = parts.next().unwrap_or_default().to_owned();
        for part in parts {
            written.push_str(URL_FUNCTION);
            let Some((inside, rest)) = part.split_once(')') else {
                written.push_str(part);
                continue;
            };
            let target = inside.trim().trim_matches(['"', '\'']);
            match self.absolute(target) {
                Some(url) => {
                    written.push('"');
                    written.push_str(&url);
                    written.push('"');
                }
                None => written.push_str(inside),
            }
            written.push(')');
            written.push_str(rest);
        }
        written
    }

    /// The `<style>` blocks of a component with their URLs made absolute.
    pub(crate) fn rewrite_component(self, source: &str) -> String {
        let Some((before, style)) = source.split_once("<style") else {
            return source.to_owned();
        };
        format!("{before}<style{}", self.rewrite_urls(style))
    }
}

/// The file an `@import` line names, when it is a file beside the stylesheet or a specifier.
fn imported(line: &str) -> Option<&str> {
    let rest = line.trim().strip_prefix(IMPORT_RULE)?.trim();
    let rest = rest.strip_suffix(';')?.trim();
    let target = rest.strip_prefix(['"', '\''])?.strip_suffix(['"', '\''])?;
    let is_remote = ABSOLUTE.iter().any(|start| target.starts_with(start));
    (!is_remote).then_some(target)
}

/// The imports of a stylesheet's `@import`s, and the statements that put its rules in the page.
fn sheet(id: &str, css: &str, style: Style<'_>) -> Result<(String, String)> {
    let mut imports = String::new();
    let mut rules = String::new();
    for line in css.lines() {
        if let Some(target) = imported(line) {
            let is_bare = !target.starts_with(['.', '/']);
            // CSS reads a bare name as a neighbour, which a module would read as a package
            let neighbour = is_bare && style.folder.join(target).is_file();
            let prefix = if neighbour { "./" } else { "" };
            let quoted = serde_json::to_string(&format!("{prefix}{target}"))?;
            imports.extend(["import ", &quoted, ";\n"]);
        } else {
            rules.push_str(line);
            rules.push('\n');
        }
    }
    let css = serde_json::to_string(&style.rewrite_urls(&rules))?;
    let id = serde_json::to_string(id)?;
    let put = format!("const css = {css};\nglobalThis.webHotStyle({id}, css);\n");
    Ok((imports, put))
}

/// A module that puts the stylesheet in the page, and replaces it in place when it changes.
pub(crate) fn stylesheet(id: &str, css: &str, style: Style<'_>) -> Result<String> {
    let (imports, put) = sheet(id, css, style)?;
    Ok(format!(
        "{imports}{put}export default css;\nimport.meta.hot.accept();\n"
    ))
}

/// The value as the default export, and a named export per key that can be one.
pub(crate) fn json(source: &str) -> Result<String> {
    let value: serde_json::Value = serde_json::from_str(source)?;
    let mut code = format!("const value = {value};\nexport default value;\n");
    if let Some(object) = value.as_object() {
        for key in object.keys().filter(|key| is_binding(key)) {
            code.extend(["export const ", key, " = value.", key, ";\n"]);
        }
    }
    Ok(code)
}

/// Whether a key can name an export beside `value`.
fn is_binding(key: &str) -> bool {
    const TAKEN: [&str; 12] = [
        "value", "default", "class", "function", "new", "return", "const", "import", "export",
        "delete", "null", "type",
    ];
    let mut characters = key.chars();
    let starts = characters
        .next()
        .is_some_and(|first| first.is_ascii_alphabetic() || first == '_' || first == '$');
    let continues = characters.all(|next| next.is_ascii_alphanumeric() || next == '_');
    starts && continues && !TAKEN.contains(&key)
}

/// A file as a module whose default export is its URL.
pub(crate) fn file_url(origin: &str, file: &str) -> Result<String> {
    let url = serde_json::to_string(&format!("{origin}{FILES}{}", encode(file)))?;
    Ok(format!("export default {url};\n"))
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use crate::serve::assets::*;

    #[test]
    fn urls_are_made_absolute_unless_they_are() {
        let style = Style {
            origin: "http://localhost:1",
            folder: Path::new("/p/styles"),
        };
        let css = "a{b:url('./x.png')} c{d:url(/y.png)} e{f:url(data:,z)}";
        assert_eq!(
            style.rewrite_urls(css),
            "a{b:url(\"http://localhost:1/@file//p/styles/x.png\")} \
             c{d:url(\"http://localhost:1/y.png\")} e{f:url(data:,z)}"
        );
    }

    #[test]
    fn a_query_or_fragment_stays_outside_the_file_name() {
        let style = Style {
            origin: "http://localhost:1",
            folder: Path::new("/p"),
        };
        assert_eq!(
            style.rewrite_urls("a{b:url(x.ttf?9a)} c{d:url(y.svg#z)}"),
            "a{b:url(\"http://localhost:1/@file//p/x.ttf?9a\")} \
             c{d:url(\"http://localhost:1/@file//p/y.svg#z\")}"
        );
    }

    #[test]
    fn json_keys_that_can_be_names_are_exports() {
        let code = json(r#"{"a":1,"b-c":2,"default":3}"#).unwrap();
        assert!(code.contains("export const a = value.a;"));
        assert!(!code.contains("b-c =") && !code.contains("const default"));
    }
}
