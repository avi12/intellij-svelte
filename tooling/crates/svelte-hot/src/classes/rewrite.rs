//! The rewrite of one class: its private names, its units of setup, and what it says it is.

use std::fmt::Write;

use oxc::ast::ast::{Class, ClassElement, PropertyKey};
use serde::Serialize;
use sha1::{Digest, Sha1};

use crate::classes::constructor::wrap_constructor;
use crate::classes::edits::Edits;
use crate::classes::fields::wrap_fields;
use crate::classes::literal::{literal, symbol_of};
use crate::classes::privates::{open_privates, Privates};
use crate::classes::HELPER;

/// How much of a unit's SHA-1 names it.
const HASH_BYTES: usize = 6;

/// A part of a class's setup: the hash of its text, and the property it sets when it does nothing
/// else. The registry reads it as a pair.
#[derive(Serialize)]
struct Unit(String, Option<String>);

/// A static field and the hash of the text that gives it its value. The name is spelled as a
/// unit's is.
#[derive(Serialize)]
struct Static(String, String);

/// The class being rewritten.
pub(super) struct Rewrite<'r, 's, 'a> {
    pub(super) edits: &'r mut Edits<'s>,
    /// The class's key: its module and name.
    pub(super) key: String,
    name: &'r str,
    pub(super) privates: Privates<'a>,
    units: Vec<Unit>,
    /// The methods that run a unit again, added after the module's last line.
    again: Vec<String>,
    /// The constructor's parameters, which those methods take too.
    pub(super) parameters: String,
}

/// What a rewritten class adds to its module, outside the class itself.
pub(super) struct Rewritten {
    /// The class's key.
    pub(super) key: String,
    /// The constants of its private names, which go first.
    pub(super) constants: String,
    /// Whether it has private fields, which are kept beside the instance.
    pub(super) is_holding: bool,
    /// The methods that run its units again, which go last.
    pub(super) again: Vec<String>,
}

fn hash_of(text: &str) -> String {
    let digest = Sha1::digest(text.as_bytes());
    let mut hex = String::with_capacity(HASH_BYTES * 2);
    for byte in digest.iter().take(HASH_BYTES) {
        // Writing to a `String` cannot fail
        let _ = write!(hex, "{byte:02x}");
    }
    hex
}

impl Rewrite<'_, '_, '_> {
    /// Notes a unit and the method that runs it again. Returns what opens its mark.
    pub(super) fn add_unit(
        &mut self,
        text: &str,
        name: Option<String>,
        body: &str,
    ) -> serde_json::Result<String> {
        let base = hash_of(text);
        let same_before = self
            .units
            .iter()
            .filter(|unit| unit.0.starts_with(&base))
            .count();
        let hash = match same_before {
            0 => base,
            count => format!("{base}-{count}"),
        };
        let (class, parameters) = (self.name, &self.parameters);
        let symbol = symbol_of(&format!("{}#{hash}", self.key))?;
        self.again.push(format!(
            "{class}.prototype[{symbol}] = function ({parameters}) {{\n{body}\n}};"
        ));
        let mark = format!(
            "{}, {}, {}",
            literal(&self.key)?,
            literal(&hash)?,
            literal(&name)?
        );
        self.units.push(Unit(hash, name));
        Ok(mark)
    }
}

/// A part of a class that gives its static fields their values.
struct Giver<'s> {
    /// The field's name as written; a static block has none.
    written: Option<String>,
    is_private: bool,
    text: &'s str,
}

impl Giver<'_> {
    /// Whether the text reads or writes the static field `name`.
    fn mentions(&self, name: &str) -> bool {
        let is_read = |mark: char| self.text.contains(&format!("{mark}{name}"));
        is_read('.') || is_read('#')
    }
}

fn givers_of<'s>(edits: &Edits<'s>, class: &Class<'_>) -> Vec<Giver<'s>> {
    let giver = |member: &ClassElement<'_>| match member {
        ClassElement::StaticBlock(block) => Some(Giver {
            written: None,
            is_private: false,
            text: edits.original(block.span),
        }),
        ClassElement::PropertyDefinition(property) if property.r#static => {
            let (written, is_private) = match &property.key {
                PropertyKey::StaticIdentifier(identifier) => (identifier.name.as_str(), false),
                PropertyKey::PrivateIdentifier(private) => (private.name.as_str(), true),
                _ => return None,
            };
            Some(Giver {
                written: Some(written.to_owned()),
                is_private,
                text: edits.original(property.span),
            })
        }
        _ => None,
    };
    class.body.body.iter().filter_map(giver).collect()
}

/// Everything that gives a static field its value: its own text, the static blocks that name it,
/// and the same of each static field those read.
fn given_by(field: usize, givers: &[Giver<'_>]) -> String {
    let mut taken = vec![false; givers.len()];
    let mut queue = vec![field];
    while let Some(next) = queue.pop() {
        let Some(giver) = givers.get(next) else {
            continue;
        };
        let is_known = taken
            .get_mut(next)
            .is_none_or(|known| std::mem::replace(known, true));
        if is_known {
            continue;
        }
        queue.extend(givers.iter().enumerate().filter_map(|(index, other)| {
            let is_read = other
                .written
                .as_ref()
                .is_some_and(|name| giver.mentions(name));
            let is_block_of = other.written.is_none()
                && giver
                    .written
                    .as_ref()
                    .is_some_and(|name| other.mentions(name));
            (is_read || is_block_of).then_some(index)
        }));
    }
    let texts = givers.iter().zip(taken).filter(|(_, is_taken)| *is_taken);
    texts.map(|(giver, _)| giver.text).collect()
}

/// The static fields, which keep their value over an edit until what gives it is another text.
fn statics_of(edits: &Edits<'_>, privates: &Privates<'_>, class: &Class<'_>) -> Vec<Static> {
    let givers = givers_of(edits, class);
    let named = |(index, giver): (usize, &Giver<'_>)| {
        let written = giver.written.as_deref()?;
        let name = privates.unit_name(written).filter(|_| giver.is_private);
        let hash = hash_of(&given_by(index, &givers));
        Some(Static(name.unwrap_or_else(|| written.to_owned()), hash))
    };
    givers.iter().enumerate().filter_map(named).collect()
}

/// Rewrites the class known as `name` in the module `id`.
pub(super) fn rewrite_class(
    edits: &mut Edits<'_>,
    id: &str,
    name: &str,
    class: &Class<'_>,
) -> serde_json::Result<Rewritten> {
    let key = format!("{id}#{name}");
    let privates = open_privates(edits, (name, &key), &class.body)?;
    let constants = privates.declarations();
    let accessors = privates.accessors();
    let mut rewrite = Rewrite {
        edits,
        key,
        name,
        privates,
        units: Vec::new(),
        again: Vec::new(),
        parameters: String::new(),
    };
    // Parameters are read once the private names in them are rewritten, and before the fields are
    // marked
    wrap_constructor(&mut rewrite, class)?;
    wrap_fields(&mut rewrite, &class.body)?;
    let statics = literal(&statics_of(rewrite.edits, &rewrite.privates, class))?;
    let units = literal(&rewrite.units)?;
    let key_text = literal(&rewrite.key)?;
    let definition = format!(
        ";{accessors}static {{ {HELPER}.define(this, {key_text}, {{ units: {units}, statics: {statics} }}); }}"
    );
    let closing_brace = class.body.span.end.saturating_sub(1);
    rewrite.edits.append_left(closing_brace, &definition);
    Ok(Rewritten {
        key: rewrite.key,
        constants,
        is_holding: !accessors.is_empty(),
        again: rewrite.again,
    })
}
