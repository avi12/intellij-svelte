//! The lines of XML elements, as `element` in `src/pipeline/descriptor/xml.ts` writes them: escaped,
//! an absent attribute left out, children indented one level.

use crate::javascript::text::push_escaped_xml;

/// The indent of one level.
const INDENT: &str = "  ";

/// The lines of a run of elements, nested ones indented.
#[derive(Debug, Default)]
pub(crate) struct Lines {
    lines: Vec<String>,
    depth: usize,
}

impl Lines {
    /// A new line holding `<name` and the attributes that are present.
    fn start<'value>(
        &self,
        name: &str,
        attributes: impl IntoIterator<Item = (&'value str, Option<&'value str>)>,
    ) -> String {
        let mut line = INDENT.repeat(self.depth);
        line.push('<');
        line.push_str(name);
        for (key, value) in attributes {
            let Some(value) = value else { continue };
            line.push(' ');
            line.push_str(key);
            line.push_str("=\"");
            push_escaped_xml(&mut line, value);
            line.push('"');
        }
        line
    }

    /// `<name .../>`.
    pub(crate) fn empty<'value>(
        &mut self,
        name: &str,
        attributes: impl IntoIterator<Item = (&'value str, Option<&'value str>)>,
    ) {
        let mut line = self.start(name, attributes);
        line.push_str("/>");
        self.lines.push(line);
    }

    /// `<name ...>text</name>`, the text escaped.
    pub(crate) fn text<'value>(
        &mut self,
        name: &str,
        attributes: impl IntoIterator<Item = (&'value str, Option<&'value str>)>,
        body: &str,
    ) {
        let mut line = self.start(name, attributes);
        line.push('>');
        push_escaped_xml(&mut line, body);
        line.push_str("</");
        line.push_str(name);
        line.push('>');
        self.lines.push(line);
    }

    /// `<name ...>`, the lines after it indented until [`Self::close`].
    pub(crate) fn open<'value>(
        &mut self,
        name: &str,
        attributes: impl IntoIterator<Item = (&'value str, Option<&'value str>)>,
    ) {
        let mut line = self.start(name, attributes);
        line.push('>');
        self.lines.push(line);
        self.depth += 1;
    }

    /// `</name>`, closing the last [`Self::open`].
    pub(crate) fn close(&mut self, name: &str) {
        self.depth = self.depth.saturating_sub(1);
        let mut line = INDENT.repeat(self.depth);
        line.push_str("</");
        line.push_str(name);
        line.push('>');
        self.lines.push(line);
    }

    /// Lines already rendered, as children of the open element.
    pub(crate) fn nest(&mut self, lines: &[String]) {
        let indent = INDENT.repeat(self.depth);
        let nested = lines.iter().map(|line| [&indent, line.as_str()].concat());
        self.lines.extend(nested);
    }

    /// The lines.
    pub(crate) fn into_lines(self) -> Vec<String> {
        self.lines
    }

    /// The lines as a file's text, each ended by a line break.
    pub(crate) fn into_text(self) -> String {
        let size = self.lines.iter().map(|line| line.len() + 1).sum();
        let mut text = String::with_capacity(size);
        for line in &self.lines {
            text.push_str(line);
            text.push('\n');
        }
        text
    }
}

/// No attributes.
pub(crate) const NONE: [(&str, Option<&str>); 0] = [];
