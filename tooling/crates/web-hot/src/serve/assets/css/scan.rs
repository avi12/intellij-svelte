//! What a stylesheet names besides itself: the addresses in its values and its `@import`s, read by
//! the rules of CSS Syntax, so what stands in a comment or a string is no address.

use std::ops::Range;

use crate::serve::assets::css::css_string;

const COMMENT_START: &str = "/*";
const COMMENT_END: &str = "*/";
const URL: &str = "url";
/// The functions whose strings are addresses too.
const IMAGE_SETS: [&str; 2] = ["image-set", "-webkit-image-set"];
const IMPORT: &str = "import";
const CHARSET: &str = "charset";
const LAYER: &str = "layer";
const SUPPORTS: &str = "supports";
const NAMESPACE: &str = "namespace";
/// The most hexadecimal digits of one escape.
const ESCAPE_DIGITS: usize = 6;
const HEXADECIMAL: u32 = 16;

/// Something in the text of a stylesheet that is about a file.
#[derive(Debug, PartialEq, Eq)]
pub(super) enum Found {
    /// The argument of `url()`, or a string of `image-set()`: `span` is what a quoted address
    /// replaces.
    Address { span: Range<usize>, target: String },
    /// An `@import` that counts, with its semicolon.
    Import { span: Range<usize>, import: Import },
    /// `@charset`, which says nothing of a text that is decoded.
    Charset { span: Range<usize> },
}

/// What an `@import` asks for.
#[derive(Debug, Default, PartialEq, Eq)]
pub(super) struct Import {
    pub(super) target: String,
    /// `layer` is an empty name.
    pub(super) layer: Option<String>,
    pub(super) supports: Option<String>,
    pub(super) media: String,
}

impl Import {
    /// The rule again, for a browser to read.
    pub(super) fn written(&self) -> String {
        let mut rule = format!("@{IMPORT} url({})", css_string(&self.target));
        match self.layer.as_deref() {
            Some("") => rule.extend([" ", LAYER]),
            Some(name) => rule.extend([" ", LAYER, "(", name, ")"]),
            None => {}
        }
        if let Some(condition) = &self.supports {
            rule.extend([" ", SUPPORTS, "(", condition, ")"]);
        }
        rule.extend([" ", &self.media, ";\n"]);
        rule
    }

    /// The blocks the rules of the import stand in: what opens them, and what closes them.
    pub(super) fn wrapping(&self) -> (String, String) {
        let mut opening = String::new();
        let mut depth = 0;
        let mut open = |rule: &str, condition: &str| {
            opening.extend(["@", rule, " ", condition, "{"]);
            depth += 1;
        };
        if !self.media.is_empty() {
            open("media", &self.media);
        }
        if let Some(condition) = &self.supports {
            open(SUPPORTS, &format!("({condition})"));
        }
        if let Some(name) = &self.layer {
            open(LAYER, name);
        }
        (opening, "}".repeat(depth))
    }
}

/// What an opened bracket belongs to.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Opened {
    /// `url(` with a string.
    Url,
    ImageSet,
    Other,
}

struct Scanner<'a> {
    css: &'a str,
    place: usize,
    opened: Vec<Opened>,
    /// Whether an `@import` here would count: only `@charset` and `@layer` statements came before.
    is_importing: bool,
    found: Vec<Found>,
}

/// The addresses, imports and `@charset`s of a stylesheet, in order.
pub(super) fn scan(css: &str) -> Vec<Found> {
    let mut scanner = Scanner {
        css,
        place: 0,
        opened: Vec::new(),
        is_importing: true,
        found: Vec::new(),
    };
    while scanner.step() {}
    scanner.found
}

fn is_name(character: char) -> bool {
    character.is_ascii_alphanumeric()
        || matches!(character, '-' | '_' | '\\')
        || !character.is_ascii()
}

impl<'a> Scanner<'a> {
    fn rest(&self) -> &'a str {
        self.css.get(self.place..).unwrap_or_default()
    }

    fn peek(&self) -> Option<char> {
        self.rest().chars().next()
    }

    fn is_next(&self, character: char) -> bool {
        self.peek() == Some(character)
    }

    fn take(&mut self) -> Option<char> {
        let next = self.peek()?;
        self.place += next.len_utf8();
        Some(next)
    }

    /// Goes over white space and comments.
    fn skip_blank(&mut self) {
        loop {
            let rest = self.rest();
            let trimmed = rest.trim_start();
            self.place += rest.len() - trimmed.len();
            if !trimmed.starts_with(COMMENT_START) {
                return;
            }
            self.skip_comment();
        }
    }

    /// Goes over the comment that starts here; one that never ends takes the rest.
    fn skip_comment(&mut self) {
        let inside = self.rest().strip_prefix(COMMENT_START).unwrap_or_default();
        let length = inside
            .find(COMMENT_END)
            .map_or(inside.len(), |end| end + COMMENT_END.len());
        self.place += COMMENT_START.len() + length;
    }

    /// The character an escape stands for, its backslash read; `None` for a line end, which only
    /// continues a string.
    fn escape(&mut self) -> Option<char> {
        let digits: String = self
            .rest()
            .chars()
            .take(ESCAPE_DIGITS)
            .take_while(char::is_ascii_hexdigit)
            .collect();
        if digits.is_empty() {
            let escaped = self.take()?;
            let is_long_line_end = escaped == '\r' && self.is_next('\n');
            if is_long_line_end {
                self.take();
            }
            return (!matches!(escaped, '\n' | '\r' | '\u{c}')).then_some(escaped);
        }
        self.place += digits.len();
        // One white space ends the digits
        if self.rest().starts_with("\r\n") {
            self.place += 2;
        } else if self.peek().is_some_and(|next| next.is_ascii_whitespace()) {
            self.take();
        }
        let point = u32::from_str_radix(&digits, HEXADECIMAL).ok()?;
        let is_none = point == 0;
        Some(
            char::from_u32(point)
                .filter(|_| !is_none)
                .unwrap_or(char::REPLACEMENT_CHARACTER),
        )
    }

    /// The character a taken one stands for: itself, unless it starts an escape.
    fn meant_by(&mut self, taken: char) -> Option<char> {
        let is_escape = taken == '\\';
        if is_escape {
            self.escape()
        } else {
            Some(taken)
        }
    }

    /// The value of the string whose quote is next.
    fn string(&mut self) -> String {
        let mut value = String::new();
        let quote = self.take();
        while let Some(next) = self.peek() {
            // A line end is where a string without its closing quote is given up
            let is_line_end = next == '\n';
            if is_line_end {
                break;
            }
            self.take();
            let is_closed = Some(next) == quote;
            if is_closed {
                break;
            }
            value.extend(self.meant_by(next));
        }
        value
    }

    /// The name that starts here, its escapes read.
    fn name(&mut self) -> String {
        let mut name = String::new();
        while let Some(next) = self.peek().filter(|next| is_name(*next)) {
            self.take();
            name.extend(self.meant_by(next));
        }
        name
    }

    fn is_at_string(&self) -> bool {
        self.rest().starts_with(['"', '\''])
    }

    /// The address without quotes that starts here, up to its closing bracket, which is left; `None` for what
    /// is no address by CSS's rules, such as one with a quote in it.
    fn bare_address(&mut self) -> Option<(Range<usize>, String)> {
        let start = self.place;
        let mut end = start;
        let mut target = String::new();
        let mut is_ended = false;
        let mut is_valid = true;
        while let Some(next) = self.peek().filter(|next| *next != ')') {
            self.take();
            if next.is_whitespace() {
                is_ended = true;
                continue;
            }
            is_valid &= !is_ended && !matches!(next, '"' | '\'' | '(');
            target.extend(self.meant_by(next));
            end = self.place;
        }
        is_valid.then_some((start..end, target))
    }

    /// Takes the next token; `false` at the end.
    fn step(&mut self) -> bool {
        self.skip_blank();
        let Some(next) = self.peek() else {
            return false;
        };
        let is_top_rule = next == '@' && self.opened.is_empty();
        if is_top_rule {
            self.rule();
            return true;
        }
        self.is_importing = false;
        if self.is_at_string() {
            self.string_token();
        } else if is_name(next) {
            self.word();
        } else {
            self.take();
            match next {
                '(' | '[' | '{' => self.opened.push(Opened::Other),
                ')' | ']' | '}' => {
                    self.opened.pop();
                }
                _ => {}
            }
        }
        true
    }

    fn string_token(&mut self) {
        let start = self.place;
        let target = self.string();
        let is_address = matches!(self.opened.last(), Some(Opened::Url | Opened::ImageSet));
        if is_address {
            let span = start..self.place;
            self.found.push(Found::Address { span, target });
        }
    }

    fn word(&mut self) {
        let name = self.name();
        if !self.is_next('(') {
            return;
        }
        self.take();
        let is_named = |known: &str| name.eq_ignore_ascii_case(known);
        if IMAGE_SETS.into_iter().any(is_named) {
            self.opened.push(Opened::ImageSet);
            return;
        }
        if !is_named(URL) {
            self.opened.push(Opened::Other);
            return;
        }
        // A comment cannot stand in `url(`
        let rest = self.rest();
        self.place += rest.len() - rest.trim_start().len();
        self.opened.push(Opened::Url);
        if self.is_at_string() {
            return;
        }
        if let Some((span, target)) = self.bare_address() {
            self.found.push(Found::Address { span, target });
        }
    }

    /// A rule of the sheet itself, up to where its block or the next rule begins.
    fn rule(&mut self) {
        let start = self.place;
        self.take();
        let name = self.name().to_ascii_lowercase();
        match name.as_str() {
            IMPORT if self.is_importing => {
                let import = self.import();
                let span = start..self.place;
                self.found.push(Found::Import { span, import });
            }
            CHARSET => {
                self.prelude();
                let span = start..self.place;
                self.found.push(Found::Charset { span });
            }
            // Its address names no file
            NAMESPACE => {
                self.is_importing = false;
                self.prelude();
            }
            LAYER => {
                self.prelude();
                // A block, whose brace is next, ends the imports; a statement does not
                self.is_importing &= !self.is_next('{');
            }
            _ => self.is_importing = false,
        }
    }

    /// The text up to the semicolon, which is taken, or up to a block, which is not.
    fn prelude(&mut self) -> &'a str {
        let start = self.place;
        let mut depth = 0_usize;
        loop {
            self.skip_blank();
            let end = self.place;
            let Some(next) = self.peek() else {
                return self.css.get(start..end).unwrap_or_default();
            };
            if self.is_at_string() {
                self.string();
                continue;
            }
            let is_block = next == '{' && depth == 0;
            if !is_block {
                self.take();
            }
            match next {
                '\\' => {
                    self.escape();
                }
                '(' | '[' | '{' if !is_block => depth += 1,
                ')' | ']' | '}' => depth = depth.saturating_sub(1),
                _ => {}
            }
            let is_over = is_block || (next == ';' && depth == 0);
            if is_over {
                return self.css.get(start..end).unwrap_or_default();
            }
        }
    }

    fn import(&mut self) -> Import {
        self.skip_blank();
        let target = if self.is_at_string() {
            self.string()
        } else {
            self.name();
            self.take();
            self.skip_blank();
            let target = if self.is_at_string() {
                self.string()
            } else {
                self.bare_address().map_or_default(|(_, target)| target)
            };
            self.arguments();
            target
        };
        let mut import = Import {
            target,
            ..Import::default()
        };
        self.skip_blank();
        if self.is_at_word(LAYER) {
            self.name();
            import.layer = Some(self.arguments_when_next());
            self.skip_blank();
        }
        if self.is_at_word(SUPPORTS) {
            self.name();
            import.supports = Some(self.arguments_when_next());
            self.skip_blank();
        }
        self.prelude().trim().clone_into(&mut import.media);
        import
    }

    fn is_at_word(&self, word: &str) -> bool {
        let rest = self.rest();
        let is_word = rest
            .get(..word.len())
            .is_some_and(|start| start.eq_ignore_ascii_case(word));
        let next = rest
            .get(word.len()..)
            .and_then(|after| after.chars().next());
        is_word && !next.is_some_and(is_name)
    }

    fn arguments_when_next(&mut self) -> String {
        if !self.is_next('(') {
            return String::new();
        }
        self.take();
        self.arguments().trim().to_owned()
    }

    /// The text up to the bracket that closes one already taken, which is taken too.
    fn arguments(&mut self) -> &'a str {
        let start = self.place;
        let mut depth = 0_usize;
        loop {
            self.skip_blank();
            let end = self.place;
            if self.is_at_string() {
                self.string();
                continue;
            }
            match self.take() {
                Some('\\') => {
                    self.escape();
                }
                Some('(') => depth += 1,
                Some(')') if depth > 0 => depth -= 1,
                Some(')') | None => return self.css.get(start..end).unwrap_or_default(),
                Some(_) => {}
            }
        }
    }
}

#[cfg(test)]
mod tests;
