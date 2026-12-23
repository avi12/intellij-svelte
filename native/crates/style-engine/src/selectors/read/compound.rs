//! Reads one compound of a selector: everything up to the next combinator.

use crate::selectors::impossible::{class_reason, element_reason};
use crate::selectors::parts::{part_named, PSEUDO_ELEMENTS};
use crate::selectors::pseudo::{SimplePseudo, SIMPLE_PSEUDOS};
use crate::selectors::read::attribute::attribute_test;
use crate::selectors::read::{argument_at, Read, SelectorReader, GLOBAL};
use crate::selectors::selector::{Combinator, Compound};
use crate::syntax::{closing, identifier, marks};

const NAMESPACE_SEPARATOR: &str = "|";
const ROOT: &str = ":root";
// CSS 2 wrote these with one colon.
const LEGACY_ELEMENTS: [&str; 4] = ["before", "after", "first-line", "first-letter"];

type Compounds = (Vec<Compound>, Vec<Combinator>);

/// A compound as it is read.
#[derive(Default)]
pub(super) struct Draft {
    pub(super) compound: Compound,
    /// Compounds that a `:global(.a .b)` put before it.
    pub(super) before: Compounds,
    /// It starts with `:global(...)`.
    pub(super) is_from_global: bool,
    /// It names something of its own: a tag, a class, an id or an attribute.
    pub(super) is_named: bool,
    pub(super) has_nesting: bool,
}

fn name_at(text: &str) -> Read<(String, usize)> {
    identifier(text)
        .map(|(name, length)| (name.into_owned(), length))
        .ok_or_else(|| format!("cannot read \"{text}\""))
}

// Where the compound ends: at the first space or combinator outside brackets.
fn compound_end(text: &str) -> usize {
    marks(text)
        .find(|mark| {
            let is_break =
                mark.byte.is_ascii_whitespace() || matches!(mark.byte, b'>' | b'+' | b'~');
            mark.depth == 0 && is_break
        })
        .map_or(text.len(), |mark| mark.index)
}

// `button` or `*`: the tag, and its length.
fn tag_at(text: &str) -> Read<(Option<String>, usize)> {
    let is_any = text.starts_with('*');
    if is_any {
        return Ok((None, 1));
    }

    name_at(text).map(|(name, length)| (Some(name.to_lowercase()), length))
}

/// Why a pseudo-class is not one the engine reads.
pub(super) fn unknown_class(name: &str) -> String {
    let supported: Vec<String> = SIMPLE_PSEUDOS
        .iter()
        .map(|(known, _)| format!(":{known}"))
        .collect();
    format!(
        ":{name} is not supported (supported: {}, :nth-child(), :nth-last-child(), :nth-of-type(), :nth-last-of-type(), :not(), :is(), :where(), :has(), :lang(), :dir())",
        supported.join(", ")
    )
}

impl SelectorReader<'_> {
    // The compound at the start of a text, `None` for a bare `:global`, and the text after it.
    pub(super) fn compound<'t>(&mut self, text: &'t str) -> Read<(Option<Compounds>, &'t str)> {
        let end = compound_end(text);
        let (own, after) = text.split_at_checked(end).unwrap_or((text, ""));
        let is_bare_global = own == GLOBAL;
        if is_bare_global {
            self.is_global = true;
            return Ok((None, after));
        }

        let mut draft = Draft::default();
        self.parts(own, &mut draft)?;
        self.ask_for_scope(own, &mut draft);
        let (mut compounds, combinators) = draft.before;
        compounds.push(draft.compound);
        Ok((Some((compounds, combinators)), after))
    }

    // Adds the class of the component, but where `:global` or what the compound names says no.
    fn ask_for_scope(&self, own: &str, draft: &mut Draft) {
        let is_unscoped = self.is_global || (draft.is_from_global && !draft.is_named);
        let is_scope = draft.compound.pseudos.contains(&SimplePseudo::Scope);
        let is_root = own.starts_with(ROOT) || (is_scope && !draft.is_named);
        let is_nested = draft.has_nesting && (draft.compound.is_scoped || !draft.is_named);
        let is_settled = is_unscoped || is_root || is_nested;
        if is_settled {
            draft.compound.is_scoped |= is_root;
            return;
        }

        draft.compound.is_scoped = true;
        if let Some(class) = &self.context.scope_class {
            draft.compound.classes.push(class.to_string());
        }
    }

    // Reads the simple selectors of a text into the compound.
    fn parts(&mut self, text: &str, draft: &mut Draft) -> Read<()> {
        let mut rest = text;
        while !rest.is_empty() {
            let has_part = draft.compound.pseudo_element.is_some();
            let is_misplaced = has_part && !rest.starts_with(GLOBAL);
            if is_misplaced {
                return Err(format!(
                    "\"{rest}\" comes after a pseudo-element: write it before, as in button:hover::before"
                ));
            }

            let length = self.part(rest, draft)?;
            rest = rest.get(length..).unwrap_or_default();
        }

        Ok(())
    }

    fn part(&mut self, text: &str, draft: &mut Draft) -> Read<usize> {
        let after = text.get(1..).unwrap_or_default();
        match text.as_bytes().first() {
            Some(b'&') => {
                self.seen.is_nesting = true;
                draft.has_nesting = true;
                let nesting = self.nesting();
                draft.compound.is_scoped = nesting.is_scoped;
                draft.compound.groups.extend(nesting.groups);
                Ok(1)
            }
            Some(b'[') => self.attribute(text, draft),
            Some(b':') => self.pseudo(text, draft),
            Some(b'.') => {
                let (name, length) = name_at(after)?;
                draft.is_named = true;
                draft.compound.classes.push(name);
                Ok(1 + length)
            }
            Some(b'#') => {
                let (name, length) = name_at(after)?;
                draft.is_named = true;
                draft.compound.ids.push(name);
                Ok(1 + length)
            }
            _ => self.tag(text, draft),
        }
    }

    // `button`, `*`, `svg|a`, `*|a`, `|a`.
    fn tag(&mut self, text: &str, draft: &mut Draft) -> Read<usize> {
        let is_in_none = text.starts_with(NAMESPACE_SEPARATOR);
        let (first, length) = if is_in_none { (None, 0) } else { tag_at(text)? };
        draft.is_named = true;
        let after = text.get(length..).unwrap_or_default();
        let Some(local) = after.strip_prefix(NAMESPACE_SEPARATOR) else {
            if let Some(url) = self.context.namespaces.foreign_default() {
                let note = format!("\"{text}\" is in the namespace {url}, where no component is");
                self.miss(note, draft);
            }

            draft.compound.tag = first;
            return Ok(length);
        };

        let (tag, local_length) = tag_at(local)?;
        draft.compound.tag = tag;
        let whole = length + NAMESPACE_SEPARATOR.len() + local_length;
        let is_possible = match &first {
            None => !is_in_none,
            Some(prefix) => self
                .context
                .namespaces
                .is_of_components(prefix)
                .ok_or_else(|| format!("no @namespace names the prefix \"{prefix}\""))?,
        };
        if !is_possible {
            let written = text.get(..whole).unwrap_or(text);
            let note = format!("\"{written}\" is in a namespace where no component is");
            self.miss(note, draft);
        }

        Ok(whole)
    }

    // The compound can never match: said once, unless `:not()` makes that no loss.
    pub(super) fn miss(&mut self, note: String, draft: &mut Draft) {
        draft.compound.pseudos.push(SimplePseudo::Never);
        if !self.is_negating {
            self.notes.push(note);
        }
    }

    fn attribute(&mut self, text: &str, draft: &mut Draft) -> Read<usize> {
        let unreadable = || {
            format!(
                "cannot read \"{text}\" as [attribute], [attribute=value], ^=, $=, *=, ~= or |=, with an i or s after the value"
            )
        };
        let close = closing(text, 0).ok_or_else(unreadable)?;
        let inside = text.get(1..close).unwrap_or_default();
        let (asked, is_possible) =
            attribute_test(inside, &self.context.namespaces).ok_or_else(unreadable)?;
        draft.is_named = true;
        draft.compound.attributes.push(asked);
        if !is_possible {
            let note = format!("\"[{inside}]\" is in a namespace no attribute here is in");
            self.miss(note, draft);
        }

        Ok(close + 1)
    }

    fn pseudo(&mut self, text: &str, draft: &mut Draft) -> Read<usize> {
        if let Some(name) = text.strip_prefix("::") {
            return self.pseudo_element(name, draft).map(|length| 2 + length);
        }

        let after = text.get(1..).unwrap_or_default();
        let (written, length) = name_at(after)?;
        let name = written.to_lowercase();
        let end = 1 + length;
        let is_call = text.as_bytes().get(end) == Some(&b'(');
        if is_call {
            let (argument, stop) = argument_at(text, end)?;
            self.functional(&name, argument, draft)?;
            return Ok(stop);
        }

        if LEGACY_ELEMENTS.contains(&name.as_str()) {
            return self.pseudo_element(after, draft).map(|length| 1 + length);
        }

        let is_global_word = name == "global";
        if is_global_word {
            return Ok(end);
        }

        if let Some(reason) = class_reason(&name) {
            self.miss(format!(":{name} never matches here: {reason}"), draft);
            return Ok(end);
        }

        let known = SIMPLE_PSEUDOS.iter().find(|(known, _)| *known == name);
        let (_, pseudo) = known.ok_or_else(|| unknown_class(&name))?;
        self.seen.is_scope |= *pseudo == SimplePseudo::Scope;
        draft.compound.pseudos.push(*pseudo);
        Ok(end)
    }

    fn pseudo_element(&mut self, text: &str, draft: &mut Draft) -> Read<usize> {
        let (written, length) = name_at(text)?;
        let name = written.to_lowercase();
        let is_call = text.as_bytes().get(length) == Some(&b'(');
        let (argument, end) = if is_call {
            argument_at(text, length)?
        } else {
            ("", length)
        };
        if let Some(part) = part_named(&name, argument) {
            draft.compound.pseudo_element = Some(part);
            return Ok(end);
        }

        if let Some(reason) = element_reason(&name) {
            self.miss(format!("::{name} is on no component: {reason}"), draft);
            return Ok(end);
        }

        let supported: Vec<String> = PSEUDO_ELEMENTS
            .iter()
            .map(|(known, _)| format!("::{known}"))
            .collect();
        Err(format!(
            "::{name} is not supported (supported: {})",
            supported.join(", ")
        ))
    }
}
