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

/// A static field and the hash of its text.
#[derive(Serialize)]
struct Static<'a>(&'a str, String);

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
    /// The constants of its private names, which go first.
    pub(super) constants: String,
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

fn statics_of<'a>(edits: &Edits<'_>, class: &Class<'a>) -> Vec<Static<'a>> {
    let named = |member: &ClassElement<'a>| {
        let ClassElement::PropertyDefinition(property) = member else {
            return None;
        };
        if !property.r#static {
            return None;
        }
        let name = match &property.key {
            PropertyKey::StaticIdentifier(identifier) => identifier.name.as_str(),
            PropertyKey::Identifier(identifier) => identifier.name.as_str(),
            _ => return None,
        };
        Some(Static(name, hash_of(edits.original(property.span))))
    };
    class.body.body.iter().filter_map(named).collect()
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
    let statics = literal(&statics_of(rewrite.edits, class))?;
    let units = literal(&rewrite.units)?;
    let key = literal(&rewrite.key)?;
    let definition = format!(
        ";static {{ {HELPER}.define(this, {key}, {{ units: {units}, statics: {statics} }}); }}"
    );
    let closing_brace = class.body.span.end.saturating_sub(1);
    rewrite.edits.append_left(closing_brace, &definition);
    Ok(Rewritten {
        constants,
        again: rewrite.again,
    })
}
