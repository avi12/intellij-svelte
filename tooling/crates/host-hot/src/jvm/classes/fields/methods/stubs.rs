//! Gives a rebuilt class the method table the running one has: what moved out goes, what the
//! sources dropped stays as a stub, and what dispatch took over only calls it. Code the build no
//! longer has may still run, such as a lambda a living object holds, and it calls the methods it
//! was compiled against: a stub hands such a call to the method that took its place.

use crate::jvm::classes::fields::bytecode::class_file::{ClassFile, Item, Reference};
use crate::jvm::classes::fields::bytecode::instructions::{opcodes, parameters, width};
use crate::jvm::classes::fields::methods::index::{Declared, Signature};
use crate::jvm::classes::fields::methods::plan::{family_side, Moves, LINKAGE};
use crate::jvm::classes::fields::methods::side::{self, loads, returns, straight};
use crate::jvm::classes::parse::{ACC_ABSTRACT, ACC_INTERFACE, ACC_PRIVATE, ACC_STATIC};

const ACC_NATIVE: u16 = 0x0100;
const ACC_BRIDGE: u16 = 0x0040;
const CONSTRUCTOR: &str = "<init>";
const CLASS_INITIALIZER: &str = "<clinit>";

/// The method that took the place of `signature`: one that differs in what it returns alone. A
/// constructor has none, even when its code moved and it stands in the sources as it did.
fn successor(moves: &Moves, owner: &str, signature: &Signature, access: u16) -> Option<Signature> {
    let (name, descriptor) = signature;
    let is_constructor = name == CONSTRUCTOR;
    if is_constructor {
        return None;
    }
    let (taken, _) = parameters(descriptor)?;
    let declared = moves.index.classes.get(owner)?;
    declared
        .methods
        .iter()
        .find(|((found, other), other_access)| {
            let is_same_link = *other_access & LINKAGE == access & LINKAGE;
            let is_written = *other_access & ACC_BRIDGE == 0;
            let is_same_call =
                found == name && parameters(other).is_some_and(|(used, _)| used == taken);
            let is_changed = other != descriptor;
            is_same_link && is_written && is_same_call && is_changed
        })
        .map(|(found, _)| found.clone())
}

/// What makes the value `from` on the stack one of type `to`; nothing when no value of `from` is.
fn converted(class: &mut ClassFile, from: &str, to: &str) -> Option<Vec<u8>> {
    let is_reference = |found: &str| found.starts_with(['L', '[']);
    let is_dropped = to == "V";
    if is_dropped {
        let is_wide = width(from) > 1;
        return Some(vec![if is_wide { opcodes::POP2 } else { opcodes::POP }]);
    }
    let is_castable = is_reference(from) && is_reference(to);
    if !is_castable {
        return None;
    }
    let name = to
        .strip_prefix('L')
        .and_then(|found| found.strip_suffix(';'))
        .unwrap_or(to);
    let [high, low] = class.pool.add_class(name)?.to_be_bytes();
    Some(vec![opcodes::CHECKCAST, high, low])
}

/// A stub that calls the method that took the place of `signature`; nothing when none did.
fn forwarding_body(
    moves: &Moves,
    class: &mut ClassFile,
    signature: &Signature,
    access: u16,
) -> Option<(Vec<u8>, usize)> {
    let is_interface = class.access & ACC_INTERFACE != 0;
    if is_interface {
        return None;
    }
    let owner = class.name()?.to_owned();
    let (name, descriptor) = successor(moves, &owner, signature, access)?;
    let (_, given) = parameters(&descriptor)?;
    let (_, wanted) = parameters(&signature.1)?;
    let conversion = converted(class, given, wanted)?;
    let own_opcode = match access & LINKAGE {
        0 => opcodes::INVOKEVIRTUAL,
        ACC_PRIVATE => opcodes::INVOKESPECIAL,
        _ => opcodes::INVOKESTATIC,
    };
    let own = Reference {
        owner: &owner,
        name: &name,
        descriptor: &descriptor,
    };
    let (opcode, index) = match moves.side_of(own_opcode, own) {
        Some(side) => {
            let elsewhere = Reference {
                owner: &side.class,
                name: side::CALL,
                descriptor: &side.descriptor,
            };
            (opcodes::INVOKESTATIC, class.pool.add_method(elsewhere)?)
        }
        None => (own_opcode, class.pool.add_method(own)?),
    };
    let (mut bytes, slots) = loads(&signature.1, access & ACC_STATIC != 0)?;
    bytes.push(opcode);
    bytes.extend(index.to_be_bytes());
    bytes.extend(conversion);
    bytes.push(returns(&signature.1)?);
    Some((bytes, slots))
}

/// What the stub of a method the sources no longer have does.
fn removed_body(
    moves: &Moves,
    class: &mut ClassFile,
    signature: &Signature,
    access: u16,
) -> Option<(Vec<u8>, usize)> {
    let (name, descriptor) = signature;
    let is_static = access & ACC_STATIC != 0;
    let (mut bytes, slots) = loads(descriptor, is_static)?;
    let is_initializer = name == CLASS_INITIALIZER;
    if is_initializer {
        return Some((vec![opcodes::RETURN], slots));
    }
    if let Some(forwarding) = forwarding_body(moves, class, signature, access) {
        return Some(forwarding);
    }
    let is_overriding = access & LINKAGE == 0 && name != CONSTRUCTOR;
    if !is_overriding {
        return Some((vec![opcodes::ACONST_NULL, opcodes::ATHROW], slots));
    }
    // A dropped override leaves what it overrode
    let parent = class.pool.class(class.parent)?.to_owned();
    let index = class.pool.add_method(Reference {
        owner: &parent,
        name,
        descriptor,
    })?;
    bytes.push(opcodes::INVOKESPECIAL);
    bytes.extend(index.to_be_bytes());
    bytes.push(returns(descriptor)?);
    Some((bytes, slots))
}

fn removed(
    moves: &Moves,
    class: &mut ClassFile,
    signature: &Signature,
    access: u16,
) -> Option<Item> {
    let has_code = access & (ACC_ABSTRACT | ACC_NATIVE) == 0;
    let mut attributes = Vec::new();
    if has_code {
        let (bytes, slots) = removed_body(moves, class, signature, access)?;
        attributes.push(straight(class, bytes, slots)?);
    }
    Some(Item {
        access,
        name: class.pool.add_text(&signature.0)?,
        descriptor: class.pool.add_text(&signature.1)?,
        attributes,
    })
}

/// A running method whose body is now the dispatch of its family.
fn dispatching(class: &mut ClassFile, signature: &Signature, i_method: usize) -> Option<()> {
    let owner = class.name()?.to_owned();
    let target = family_side(&owner, signature);
    let (mut bytes, slots) = loads(&signature.1, false)?;
    let index = class.pool.add_method(Reference {
        owner: &target.class,
        name: side::CALL,
        descriptor: &target.descriptor,
    })?;
    bytes.push(opcodes::INVOKESTATIC);
    bytes.extend(index.to_be_bytes());
    bytes.push(returns(&signature.1)?);
    let attribute = straight(class, bytes, slots)?;
    class.methods.get_mut(i_method)?.attributes = vec![attribute];
    Some(())
}

fn signature_of(class: &ClassFile, method: &Item) -> Option<Signature> {
    let (name, descriptor) = class.signature(method)?;
    Some((name.to_owned(), descriptor.to_owned()))
}

/// Whether `class` changed; nothing when its table could not be made.
pub(super) fn restore(moves: &Moves, owner: &str, class: &mut ClassFile) -> Option<bool> {
    let Some(before) = moves.running.get(owner) else {
        return Some(false);
    };
    let mut is_changed = false;
    let methods = std::mem::take(&mut class.methods);
    for mut method in methods {
        let signature = signature_of(class, &method)?;
        let key = (owner.to_owned(), signature);
        let old = before.methods.get(&key.1);
        let is_same_link = old.is_some_and(|old| old & LINKAGE == method.access & LINKAGE);
        let is_moved_ctor = key.1 .0 == CONSTRUCTOR
            && moves
                .ctors
                .contains_key(&(owner.to_owned(), key.1 .1.clone()));
        let is_moved = !is_same_link
            && (moves.direct.contains(&key) || moves.members.contains_key(&key) || is_moved_ctor);
        // A constructor the running class has, whose code moved all the same: nothing calls it
        let is_emptied = is_same_link && is_moved_ctor;
        if is_emptied {
            is_changed = true;
            let stub = removed(moves, class, &key.1, method.access)?;
            class.methods.push(stub);
            continue;
        }
        if is_moved {
            is_changed = true;
            continue;
        }
        if let Some(old) = old.filter(|old| is_same_link && **old != method.access) {
            method.access = *old;
            is_changed = true;
        }
        class.methods.push(method);
    }
    is_changed |= add_removed(moves, class, before)?;
    for i_method in 0..class.methods.len() {
        let signature = signature_of(class, class.methods.get(i_method)?)?;
        if moves
            .stubbed
            .contains(&(owner.to_owned(), signature.clone()))
        {
            dispatching(class, &signature, i_method)?;
            is_changed = true;
        }
    }
    Some(is_changed)
}

fn add_removed(moves: &Moves, class: &mut ClassFile, before: &Declared) -> Option<bool> {
    let present: Vec<Signature> = class
        .methods
        .iter()
        .filter_map(|method| signature_of(class, method))
        .collect();
    let mut is_changed = false;
    for (signature, &access) in &before.methods {
        if present.contains(signature) {
            continue;
        }
        let stub = removed(moves, class, signature, access)?;
        class.methods.push(stub);
        is_changed = true;
    }
    Some(is_changed)
}
