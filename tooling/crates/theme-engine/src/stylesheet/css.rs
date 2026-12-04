//! Reads a `<style>` as the Svelte compiler does, which a theme needs: property names keep their
//! case, and a `;` inside quotes or `url()` is part of the value. The runtime engine's reader
//! lower-cases properties and refuses `::editor(KEY)`, so it cannot answer for a theme.

use style_engine::javascript::js_trim;

use crate::{Error, Result};

const COMMENT_OPEN: &str = "/*";
const COMMENT_CLOSE: &str = "*/";
const HTML_COMMENT_OPEN: &str = "<!--";
const HTML_COMMENT_CLOSE: &str = "-->";
const STYLE_CLOSE: &str = "</style";
const CUSTOM_PREFIX: &str = "--";
const UNCLOSED: &str = "the <style> ends inside a rule: close every {";

/// One `property: value`, both as written.
#[derive(Debug, Clone)]
pub(crate) struct Declaration {
    pub(crate) property: String,
    pub(crate) value: String,
}

/// A rule: its selector list as written, and its declarations.
#[derive(Debug)]
pub(crate) struct Rule<'a> {
    pub(crate) prelude: &'a str,
    pub(crate) declarations: Vec<Declaration>,
}

// A cursor over the text of a stylesheet.
struct Reader<'a> {
    text: &'a str,
    index: usize,
    file: &'a str,
}

impl<'a> Reader<'a> {
    fn rest(&self) -> &'a str {
        self.text.get(self.index..).unwrap_or_default()
    }

    fn peek(&self) -> Option<char> {
        self.rest().chars().next()
    }

    fn eat(&mut self, token: &str) -> bool {
        let is_next = self.rest().starts_with(token);
        if is_next {
            self.index += token.len();
        }

        is_next
    }

    fn bump(&mut self) {
        self.index += self.peek().map_or(0, char::len_utf8);
    }

    fn error(&self, message: &str) -> Error {
        Error::Build(format!("{}: {message}", self.file))
    }

    fn skip_past(&mut self, closing: &str) -> Result<()> {
        let found = self.rest().find(closing);
        let found = found.ok_or_else(|| self.error("a comment of the <style> is never closed"))?;
        self.index += found + closing.len();
        Ok(())
    }

    fn skip_comment(&mut self) -> Result<()> {
        self.index += COMMENT_OPEN.len();
        self.skip_past(COMMENT_CLOSE)
    }

    fn skip_space(&mut self) {
        let rest = self.rest();
        self.index += rest.len() - rest.trim_start().len();
    }

    fn skip_blank(&mut self) -> Result<()> {
        loop {
            self.skip_space();
            if self.eat(COMMENT_OPEN) {
                self.skip_past(COMMENT_CLOSE)?;
            } else if self.eat(HTML_COMMENT_OPEN) {
                self.skip_past(HTML_COMMENT_CLOSE)?;
            } else {
                return Ok(());
            }
        }
    }

    fn is_finished(&self) -> bool {
        self.rest().is_empty() || self.rest().starts_with(STYLE_CLOSE)
    }

    // A value up to the `;`, `{` or `}` that ends it, comments left out.
    fn value(&mut self) -> Result<String> {
        let mut value = String::new();
        let mut quote = None;
        let mut is_in_url = false;
        let mut is_escaped = false;
        while let Some(character) = self.peek() {
            let is_bare = !is_in_url && quote.is_none();
            let is_closing_quote = quote == Some(character);
            let is_opening_quote = quote.is_none() && matches!(character, '"' | '\'');
            let is_url_open = character == '(' && value.ends_with("url");
            let is_backslash = character == '\\';
            let is_closing_bracket = character == ')';
            let is_terminator = is_bare && matches!(character, ';' | '{' | '}');
            let is_comment_open = is_bare && self.rest().starts_with(COMMENT_OPEN);
            if is_escaped {
                value.push('\\');
                is_escaped = false;
            } else if is_backslash {
                is_escaped = true;
                self.bump();
                continue;
            } else if is_closing_quote {
                quote = None;
            } else if is_closing_bracket {
                is_in_url = false;
            } else if is_opening_quote {
                quote = Some(character);
            } else if is_url_open {
                is_in_url = true;
            } else if is_terminator {
                return Ok(js_trim(&value).to_owned());
            } else if is_comment_open {
                self.skip_comment()?;
                continue;
            }

            value.push(character);
            self.bump();
        }

        Err(self.error(UNCLOSED))
    }

    // The selector list up to its `{`, without the blank space and comments after it.
    fn prelude(&mut self) -> Result<&'a str> {
        let start = self.index;
        let mut end = start;
        let mut quote = None;
        let mut depth = 0_usize;
        while let Some(character) = self.peek() {
            let is_bare = quote.is_none() && depth == 0;
            let is_open = is_bare && character == '{';
            if is_open {
                return Ok(self.text.get(start..end).unwrap_or_default());
            }

            let is_comment = quote.is_none() && self.eat(COMMENT_OPEN);
            if is_comment {
                self.skip_past(COMMENT_CLOSE)?;
                continue;
            }

            self.bump();
            let is_closing_quote = quote == Some(character);
            let is_backslash = character == '\\';
            if is_backslash {
                self.bump();
            } else if is_closing_quote {
                quote = None;
            } else if quote.is_none() {
                match character {
                    '"' | '\'' => quote = Some(character),
                    '(' | '[' => depth += 1,
                    ')' | ']' => depth = depth.saturating_sub(1),
                    _ => {}
                }
            }

            if !character.is_whitespace() {
                end = self.index;
            }
        }

        Err(self.error("a selector of the <style> has no { block }"))
    }

    fn declaration(&mut self) -> Result<Declaration> {
        let rest = self.rest();
        let length = rest
            .find(|character: char| character.is_whitespace() || character == ':')
            .unwrap_or(rest.len());
        let property = rest.get(..length).unwrap_or_default().to_owned();
        self.index += length;
        self.skip_space();
        self.eat(":");
        self.skip_space();
        let value = self.value()?;
        let is_empty = value.is_empty() && !property.starts_with(CUSTOM_PREFIX);
        if is_empty {
            return Err(self.error(&format!("\"{property}\" has no value")));
        }

        let is_closing = self.rest().starts_with('}');
        let is_ended = is_closing || self.eat(";");
        if !is_ended {
            return Err(self.error(&format!("\"{property}: {value}\" needs a ; after it")));
        }

        Ok(Declaration { property, value })
    }

    // Whether the next item of a block is a nested rule rather than a declaration.
    fn is_nested(&mut self) -> Result<bool> {
        let is_at_rule = self.rest().starts_with('@');
        if is_at_rule {
            return Ok(true);
        }

        let start = self.index;
        self.value()?;
        let is_block = self.rest().starts_with('{');
        self.index = start;
        Ok(is_block)
    }

    fn rule(&mut self) -> Result<Rule<'a>> {
        let prelude = self.prelude()?;
        self.eat("{");
        let mut declarations = Vec::new();
        loop {
            self.skip_blank()?;
            if self.eat("}") {
                return Ok(Rule {
                    prelude,
                    declarations,
                });
            }

            if self.rest().is_empty() {
                return Err(self.error(UNCLOSED));
            }

            if self.is_nested()? {
                return Err(self.error("a rule of a theme cannot be nested"));
            }

            declarations.push(self.declaration()?);
        }
    }

    fn at_rule_error(&self) -> Error {
        let rest = self.rest();
        let length = rest
            .find(|character: char| !character.is_ascii_alphanumeric() && character != '-')
            .unwrap_or(rest.len());
        let name = rest.get(..length).unwrap_or_default();
        self.error(&format!(
            "@{name} is not part of a theme: use light-dark() for the two themes"
        ))
    }
}

// The index just past the `>` that ends the start tag whose name ends at `from`.
fn tag_end(source: &str, from: usize) -> Option<usize> {
    let mut quote = None;
    for (index, character) in source.get(from..)?.char_indices() {
        let is_closing_quote = quote == Some(character);
        if is_closing_quote {
            quote = None;
        } else if quote.is_none() {
            match character {
                '"' | '\'' => quote = Some(character),
                '>' => return Some(from + index + 1),
                _ => {}
            }
        }
    }

    None
}

// Whether `source` opens the tag `<name` at its start.
fn opens(source: &str, name: &str) -> bool {
    source
        .strip_prefix('<')
        .and_then(|rest| rest.strip_prefix(name))
        .is_some_and(|rest| {
            rest.starts_with(|next: char| next.is_whitespace() || matches!(next, '>' | '/'))
        })
}

// Where the CSS of the file's top-level `<style>` starts; comments and scripts are stepped over.
fn style_start(source: &str) -> Option<usize> {
    let mut index = 0;
    while let Some(found) = source.get(index..).and_then(|rest| rest.find('<')) {
        let start = index + found;
        let rest = source.get(start..)?;
        let skipped = if rest.starts_with(HTML_COMMENT_OPEN) {
            rest.find(HTML_COMMENT_CLOSE)?
        } else if opens(rest, "script") {
            rest.find("</script")?
        } else if opens(rest, "style") {
            let end = tag_end(source, start + 1)?;
            let is_self_closing = source.get(..end)?.ends_with("/>");
            return (!is_self_closing).then_some(end);
        } else {
            0
        };
        index = start + skipped + 1;
    }

    None
}

/// The rules of a component's `<style>`, none when it has none.
pub(crate) fn rules_of<'a>(source: &'a str, file: &'a str) -> Result<Vec<Rule<'a>>> {
    let Some(start) = style_start(source) else {
        return Ok(Vec::new());
    };
    let mut reader = Reader {
        text: source,
        index: start,
        file,
    };
    let mut rules = Vec::new();
    loop {
        reader.skip_blank()?;
        if reader.is_finished() {
            return Ok(rules);
        }

        if reader.eat("@") {
            return Err(reader.at_rule_error());
        }

        rules.push(reader.rule()?);
    }
}
