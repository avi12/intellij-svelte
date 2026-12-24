//! Stylesheets, whatever they come from: a component's `<style>`, a `.css` file and a CSS module go
//! the same way.

use std::fmt::Write;
use std::path::PathBuf;

use crate::error::Result;
use crate::serve::assets::css::address::is_complete;
use crate::serve::assets::css::scan::{scan, Found, Import};

mod address;
mod scan;

pub(crate) use address::{file_address, Style};

/// The query of the module that gives a stylesheet's rules to the one that imports it.
pub(crate) const PART_QUERY: &str = "css-part";
/// The names of the namespaces of those modules, unlike any a component has.
const PART: &str = "__webHotPart";

/// What puts a sheet in the page, up to its arguments.
const PUT: &str = "\nglobalThis.webHotStyle(";
const ACCEPT: &str = "import.meta.hot.accept();\n";

/// A piece of a stylesheet, in its order.
enum Piece {
    Text(String),
    /// The rules of the stylesheet `specifier` names, inside blocks for the conditions.
    Part {
        specifier: String,
        opening: String,
        closing: String,
    },
}

/// A stylesheet as the page takes it.
pub(crate) struct Sheet {
    pieces: Vec<Piece>,
    /// Its own rules, after what it imports.
    rules: String,
    /// `@import`s of other servers, which have to come before any rule.
    remote: String,
    /// The files its addresses name.
    pub(crate) files: Vec<PathBuf>,
}

fn quoted(text: &str) -> Result<String> {
    Ok(serde_json::to_string(text)?)
}

/// The text as a string of CSS.
fn css_string(text: &str) -> String {
    let mut written = String::from('"');
    for next in text.chars() {
        match next {
            '"' | '\\' => written.extend(['\\', next]),
            '\n' => written.push_str("\\a "),
            _ => written.push(next),
        }
    }
    written.push('"');
    written
}

/// What a module imports an `@import`ed stylesheet by: the neighbour CSS reads a bare name as, which a
/// module would read as a package, or else what the project's resolver knows.
fn specifier(target: &str, style: Style<'_>) -> String {
    let is_beside = !target.starts_with('/') && style.folder.join(target).is_file();
    let is_neighbour = is_beside || target.starts_with('.');
    let named = if is_neighbour {
        let (file, _) = style.named(target);
        crate::urls::slashed(&file)
    } else {
        target
            .split(['?', '#'])
            .next()
            .unwrap_or_default()
            .to_owned()
    };
    format!("{named}?{PART_QUERY}")
}

/// A component's source whose code holds its own styles, with the addresses in them made absolute, and
/// the files they name.
pub(crate) fn with_addresses(source: &str, style: Style<'_>) -> (String, Vec<PathBuf>) {
    let mut written = String::new();
    let mut files = Vec::new();
    let mut rest = source;
    while let Some(start) = rest.find("<style") {
        let (before, element) = rest.split_at(start);
        let end = element.find("</style").unwrap_or(element.len());
        let (block, after) = element.split_at(end);
        written.push_str(before);
        let mut place = 0;
        for found in scan(block) {
            let Found::Address { span, target } = found else {
                continue;
            };
            let Some((address, file)) = style.absolute(&target) else {
                continue;
            };
            written.push_str(block.get(place..span.start).unwrap_or_default());
            written.push_str(&css_string(&address));
            place = span.end;
            files.extend(file);
        }
        written.push_str(block.get(place..).unwrap_or_default());
        rest = after;
    }
    written.push_str(rest);
    (written, files)
}

/// The module of `with { type: "css" }`, from the module that puts the same sheet in the page: one
/// `CSSStyleSheet` for as long as the page lives. `None` when the module is no stylesheet's.
pub(crate) fn constructed(module: &str) -> Option<String> {
    // No text of the sheet holds a line end that is not escaped
    let (text, _) = module.split_once(PUT)?;
    Some(format!(
        "{text}\nexport default globalThis.webHotSheet(import.meta.hot, css);\n{ACCEPT}"
    ))
}

impl Sheet {
    /// Reads a stylesheet: its addresses lead to the server's files from any page, and its imports are
    /// apart.
    pub(crate) fn read(css: &str, style: Style<'_>) -> Self {
        let mut sheet = Self {
            pieces: Vec::new(),
            rules: String::new(),
            remote: String::new(),
            files: Vec::new(),
        };
        let mut place = 0;
        for found in scan(css) {
            let (Found::Address { span, .. }
            | Found::Import { span, .. }
            | Found::Charset { span }) = &found;
            let before = css.get(place..span.start).unwrap_or_default();
            sheet.rules.push_str(before);
            place = span.end;
            match &found {
                Found::Address { target, .. } => {
                    let Some((address, file)) = style.absolute(target) else {
                        sheet
                            .rules
                            .push_str(css.get(span.clone()).unwrap_or_default());
                        continue;
                    };
                    sheet.rules.push_str(&css_string(&address));
                    sheet.files.extend(file);
                }
                Found::Import { import, .. } => sheet.import(import, style),
                Found::Charset { .. } => {}
            }
        }
        sheet.rules.push_str(css.get(place..).unwrap_or_default());
        sheet
    }

    fn import(&mut self, import: &Import, style: Style<'_>) {
        if import.target.is_empty() {
            return;
        }
        let (opening, closing) = import.wrapping();
        if is_complete(&import.target) {
            self.remote.push_str(&import.written());
            return;
        }
        self.pieces
            .push(Piece::Text(std::mem::take(&mut self.rules)));
        self.pieces.push(Piece::Part {
            specifier: specifier(&import.target, style),
            opening,
            closing,
        });
    }

    /// Its own rules, which alone a CSS module scopes.
    pub(crate) fn rules(&self) -> &str {
        &self.rules
    }

    /// The sheet with its own rules replaced.
    pub(crate) fn with_rules(mut self, rules: String) -> Self {
        self.rules = rules;
        self
    }

    /// Imports the parts, on one line.
    pub(crate) fn imports(&self) -> Result<String> {
        let mut imports = String::new();
        for (i_part, specifier) in self.parts().enumerate() {
            let quoted = quoted(specifier)?;
            // Writing to a string cannot fail
            let _ = write!(imports, "import * as {PART}{i_part} from {quoted};");
        }
        Ok(imports)
    }

    fn parts(&self) -> impl Iterator<Item = &str> {
        self.pieces.iter().filter_map(|piece| match piece {
            Piece::Part { specifier, .. } => Some(specifier.as_str()),
            Piece::Text(_) => None,
        })
    }

    /// The expression of the `@import`s of other servers, those of the parts included.
    fn remote_expression(&self) -> Result<String> {
        let mut expression = quoted(&self.remote)?;
        for i_part in 0..self.parts().count() {
            // Writing to a string cannot fail
            let _ = write!(expression, " + {PART}{i_part}.remote");
        }
        Ok(expression)
    }

    fn rules_expression(&self) -> Result<String> {
        let mut terms = Vec::new();
        let mut text = String::new();
        let mut parts = 0;
        for piece in &self.pieces {
            match piece {
                Piece::Text(rules) => text.push_str(rules),
                Piece::Part {
                    opening, closing, ..
                } => {
                    text.push_str(opening);
                    terms.push(quoted(&std::mem::take(&mut text))?);
                    terms.push(format!("{PART}{parts}.rules"));
                    parts += 1;
                    text.push_str(closing);
                    text.push('\n');
                }
            }
        }
        text.push_str(&self.rules);
        terms.push(quoted(&text)?);
        Ok(terms.join(" + "))
    }

    /// The expression of the whole text.
    pub(crate) fn expression(&self) -> Result<String> {
        let rules = self.rules_expression()?;
        let is_alone = self.pieces.is_empty() && self.remote.is_empty();
        if is_alone {
            return Ok(rules);
        }
        Ok(format!("{} + {rules}", self.remote_expression()?))
    }

    /// The statements that put the sheet in the page under `id`, on lines of their own; `css` is its text.
    pub(crate) fn put(&self, id: &str) -> Result<String> {
        let css = self.expression()?;
        Ok(format!("const css = {css};{PUT}{}, css);\n", quoted(id)?))
    }

    /// A module that puts the sheet in the page, and replaces it in place when it changes.
    pub(crate) fn module(&self, id: &str) -> Result<String> {
        let imports = self.imports()?;
        let put = self.put(id)?;
        Ok(format!("{imports}\n{put}export default css;\n{ACCEPT}"))
    }

    /// The module of its text alone, for a page that puts it where it wants.
    pub(crate) fn text(&self) -> Result<String> {
        Ok(format!(
            "{}\nexport default {};\n",
            self.imports()?,
            self.expression()?
        ))
    }

    /// The module a stylesheet that imports this one reads its text from.
    pub(crate) fn part(&self) -> Result<String> {
        let imports = self.imports()?;
        let remote = self.remote_expression()?;
        let rules = self.rules_expression()?;
        Ok(format!(
            "{imports}\nexport const remote = {remote};\nexport const rules = {rules};\n"
        ))
    }
}

#[cfg(test)]
mod tests;
