//! Lets a method be added, removed or made private or static on a class that runs. The JVM only
//! redefines bodies, so the class keeps the method table it runs with: a new method's body goes to
//! a hidden nest mate, reached through a small generated class the call sites are sent to, and a
//! method the sources dropped stays as a stub. A new override of a plugin method turns the body the
//! JVM already dispatches to into a dispatch over the receiver's class.

mod body;
mod ctor;
mod index;
mod plan;
mod side;
mod stubs;

use std::collections::BTreeSet;

use crate::jvm::classes::fields::bytecode::class_file::{ClassFile, Reference};
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes};
use crate::jvm::classes::fields::initial::code_of;
use crate::jvm::classes::fields::plan::Classes;
use crate::jvm::classes::fields::Rewritten;

use plan::Method;
pub(super) use plan::Moves;

/// The bytes of an `invokestatic`.
const STATIC_CALL_LENGTH: usize = 3;
/// The kinds of method handle that call a method (JVMS 5.4.3.5).
const REF_INVOKE_VIRTUAL: u8 = 5;
const REF_INVOKE_STATIC: u8 = 6;
const REF_INVOKE_SPECIAL: u8 = 7;
const REF_INVOKE_INTERFACE: u8 = 9;

/// A call of `target` in the place of an invoke, padded to the length the invoke had.
pub(super) fn replace_call(
    class: &mut ClassFile,
    bytes: &mut [u8],
    span: (usize, usize),
    target: Reference<'_>,
) -> Option<()> {
    let (offset, length) = span;
    let [high, low] = class.pool.add_method(target)?.to_be_bytes();
    let written = bytes.get_mut(offset..offset + length)?;
    written.fill(opcodes::NOP);
    written
        .get_mut(..STATIC_CALL_LENGTH)?
        .copy_from_slice(&[opcodes::INVOKESTATIC, high, low]);
    Some(())
}

fn redirect_method(class: &mut ClassFile, i_method: usize, moves: &Moves) -> Option<bool> {
    let method = class.methods.get(i_method)?;
    let mut code = code_of(class, method)?;
    let uses: Vec<(usize, usize, plan::Side)> = decode(&code.bytes)?
        .iter()
        .filter_map(|found| {
            let called = class.pool.reference(found.index()?)?;
            let side = moves.side_of(found.opcode, called)?;
            Some((found.offset, found.end() - found.offset, side))
        })
        .collect();
    if uses.is_empty() {
        return Some(false);
    }
    for (offset, length, side) in uses {
        let target = Reference {
            owner: &side.class,
            name: side::CALL,
            descriptor: &side.descriptor,
        };
        replace_call(class, &mut code.bytes, (offset, length), target)?;
    }
    let body = code.write()?;
    let name = class.pool.add_text("Code")?;
    let method = class.methods.get_mut(i_method)?;
    method
        .attributes
        .iter_mut()
        .find(|found| found.name == name)?
        .body = body;
    Some(true)
}

impl Moves {
    /// Sends every call in `class` of a method the running JVM has no slot for to its new place.
    pub(super) fn redirect(&self, class: &mut ClassFile) -> bool {
        let handles = class.pool.redirect_handles(&|kind, used| {
            let opcode = match kind {
                REF_INVOKE_VIRTUAL => opcodes::INVOKEVIRTUAL,
                REF_INVOKE_STATIC => opcodes::INVOKESTATIC,
                REF_INVOKE_SPECIAL => opcodes::INVOKESPECIAL,
                REF_INVOKE_INTERFACE => opcodes::INVOKEINTERFACE,
                _ => return None,
            };
            let side = self.side_of(opcode, used)?;
            Some((side.class, side::CALL.to_owned(), side.descriptor))
        });
        let mut is_changed = handles.unwrap_or_default();
        for i_method in 0..class.methods.len() {
            // A method without code calls nothing
            is_changed |= redirect_method(class, i_method, self).unwrap_or_default();
            is_changed |= ctor::redirect(class, i_method, &self.ctors).unwrap_or_default();
        }
        is_changed
    }

    /// Writes the new places and gives each class the method table it runs with; answers the
    /// classes it changed.
    pub(super) fn apply(&self, classes: &mut Classes, result: &mut Rewritten) -> BTreeSet<String> {
        // Every body is taken out before any class loses one
        let failed = side::write(self, classes, result);
        result.platform = self.platform_overrides();
        let mut changed = BTreeSet::new();
        for (name, class) in classes.iter_mut() {
            match stubs::restore(self, name, class) {
                Some(true) => {
                    changed.insert(name.clone());
                }
                Some(false) => {}
                None => {
                    let reason = "cannot be rewritten for a development run".to_owned();
                    result.blocked.insert(name.clone(), reason);
                }
            }
        }
        for (name, reason) in self.blocked.iter().chain(&failed) {
            result.blocked.insert(name.clone(), reason.clone());
        }
        changed
    }
}

#[cfg(test)]
mod tests;
