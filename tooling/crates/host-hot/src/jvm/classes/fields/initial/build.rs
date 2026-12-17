//! Writes the class that runs a statement: `static void run(Owner)` over a copy of the owner's
//! pool, so every index in the moved instructions still means what it did.

use std::collections::BTreeSet;

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item};
use crate::jvm::classes::fields::bytecode::frames::{self, Frame, Type};
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes, Code, Handler};
use crate::jvm::classes::fields::initial::slice::{Source, Statement};
use crate::jvm::classes::fields::initial::Wanted;
use crate::jvm::classes::fields::names::GENERATED_MARK;

/// What the operands of a switch are aligned to.
const SWITCH_ALIGNMENT: usize = size_of::<i32>();
const PUBLIC_STATIC: u16 = 0x0009;
const PRIVATE: u16 = 0x0002;
const SUPER: u16 = 0x0020;

/// The instructions that put the kept parameters back into their locals.
fn prologue(class: &mut ClassFile, statement: &Statement) -> Option<Vec<u8>> {
    let mut bytes = Vec::new();
    for restored in &statement.prologue {
        let descriptor = restored.descriptor.as_str();
        let is_reference = descriptor.starts_with(['L', '[']);
        match &restored.read {
            Source::Default(default) => bytes.extend(&default.push),
            Source::Kept(read) => {
                bytes.push(opcodes::ALOAD_0);
                bytes.extend(read);
                if is_reference {
                    let name = descriptor
                        .strip_prefix('L')
                        .and_then(|found| found.strip_suffix(';'))
                        .unwrap_or(descriptor);
                    bytes.push(opcodes::CHECKCAST);
                    bytes.extend(class.pool.add_class(name)?.to_be_bytes());
                }
            }
        }
        bytes.push(match descriptor {
            "J" => opcodes::LSTORE,
            "F" => opcodes::FSTORE,
            "D" => opcodes::DSTORE,
            _ if is_reference => opcodes::ASTORE,
            _ => opcodes::ISTORE,
        });
        bytes.push(u8::try_from(restored.local).ok()?);
    }
    // A switch is padded by its offset, so the statement keeps its offset's remainder
    let aligned = (statement.start % SWITCH_ALIGNMENT + SWITCH_ALIGNMENT
        - bytes.len() % SWITCH_ALIGNMENT)
        % SWITCH_ALIGNMENT;
    bytes.extend(std::iter::repeat_n(opcodes::NOP, aligned));
    Some(bytes)
}

/// Where the moved instruction that was at `offset` is now.
fn shifted(offset: usize, statement: &Statement, base: usize) -> Option<u16> {
    u16::try_from(offset.checked_sub(statement.start)? + base).ok()
}

/// The frame as the moved statement has it: a local it was never given is unknown there.
fn moved(
    frame: &Frame,
    written: &BTreeSet<u16>,
    statement: &Statement,
    base: usize,
) -> Option<Frame> {
    let move_type = |held: Type| match held {
        Type::Uninitialized(offset) => {
            shifted(offset.into(), statement, base).map(Type::Uninitialized)
        }
        other => Some(other),
    };
    let mut local = 0_u16;
    let mut locals = Vec::new();
    for held in &frame.locals {
        if written.contains(&local) {
            locals.push(move_type(*held)?);
        } else {
            locals.extend(std::iter::repeat_n(Type::Top, held.slots()));
        }
        local += u16::try_from(held.slots()).ok()?;
    }
    let known = locals
        .iter()
        .rposition(|held| *held != Type::Top)
        .map_or(0, |last| last + 1);
    locals.truncate(known);
    Some(Frame {
        offset: shifted(frame.offset, statement, base)?.into(),
        locals,
        stack: frame
            .stack
            .iter()
            .map(|held| move_type(*held))
            .collect::<Option<_>>()?,
    })
}

fn moved_frames(code: &Code, statement: &Statement, base: usize) -> Option<Vec<Frame>> {
    let instructions = decode(&code.bytes)?;
    let mut given: BTreeSet<u16> = statement.prologue.iter().map(|found| found.local).collect();
    given.insert(0);
    statement
        .frames
        .iter()
        .filter(|frame| (statement.start..=statement.end).contains(&frame.offset))
        .map(|frame| {
            let mut written = given.clone();
            written.extend(
                instructions
                    .iter()
                    .filter(|found| (statement.start..frame.offset).contains(&found.offset))
                    .filter_map(|found| found.locals().1),
            );
            moved(frame, &written, statement, base)
        })
        .collect()
}

/// The constructor's code as a nest mate may run it: a class calls its own private method with
/// `invokespecial`, which another may only do with `invokevirtual`.
fn callable(class: &ClassFile, code: &Code) -> Option<Vec<u8>> {
    let owner = class.name()?;
    let own_private: BTreeSet<(&str, &str)> = class
        .methods
        .iter()
        .filter(|method| method.access & PRIVATE != 0)
        .filter_map(|method| class.signature(method))
        .collect();
    let mut bytes = code.bytes.clone();
    for found in decode(&code.bytes)? {
        let called = found.index().and_then(|index| class.pool.reference(index));
        let is_private_call = found.opcode == opcodes::INVOKESPECIAL
            && called.is_some_and(|called| {
                // A constructor is only ever called with `invokespecial`
                let is_own = called.owner == owner && called.name != "<init>";
                is_own && own_private.contains(&(called.name, called.descriptor))
            });
        if is_private_call {
            *bytes.get_mut(found.offset)? = opcodes::INVOKEVIRTUAL;
        }
    }
    Some(bytes)
}

fn code_of(
    wanted: &Wanted<'_>,
    class: &mut ClassFile,
    code: &Code,
    statement: &Statement,
) -> Option<Code> {
    let mut bytes = prologue(class, statement)?;
    let base = bytes.len();
    let whole = callable(wanted.class, code)?;
    bytes.extend(whole.get(statement.start..statement.end)?);
    bytes.push(opcodes::RETURN);
    let shift = |offset: u16| shifted(offset.into(), statement, base);
    let handlers = code
        .handlers
        .iter()
        .filter(|found| (statement.start..statement.end).contains(&usize::from(found.start)))
        .map(|found| {
            Some(Handler {
                start: shift(found.start)?,
                end: shift(found.end)?,
                target: shift(found.target)?,
                catch: found.catch,
            })
        })
        .collect::<Option<_>>()?;
    let table = moved_frames(code, statement, base)?;
    let mut attributes = Vec::new();
    if !table.is_empty() {
        attributes.push(Attribute {
            name: class.pool.add_text("StackMapTable")?,
            body: frames::write(&table)?,
        });
    }
    Some(Code {
        max_stack: statement
            .prologue
            .iter()
            .filter_map(|restored| match &restored.read {
                Source::Default(default) => Some(default.max_stack),
                Source::Kept(_) => None,
            })
            .fold(code.max_stack.max(2), u16::max),
        // The owner is the first argument, which a class initializer has no room for
        max_locals: code.max_locals.max(1),
        bytes,
        handlers,
        attributes,
    })
}

pub(super) fn class_of(wanted: &Wanted<'_>, code: &Code, statement: &Statement) -> Option<Vec<u8>> {
    let owner = wanted.class.name()?.to_owned();
    let mut class = wanted.class.clone();
    class
        .attributes
        .retain(|found| wanted.class.pool.text(found.name) == Some("BootstrapMethods"));
    class.this = class
        .pool
        .add_class(&format!("{owner}{GENERATED_MARK}init"))?;
    class.parent = class.pool.add_class("java/lang/Object")?;
    class.access = SUPER;
    class.interfaces.clear();
    class.fields.clear();
    let body = code_of(wanted, &mut class, code, statement)?;
    let attribute = Attribute {
        name: class.pool.add_text("Code")?,
        body: body.write()?,
    };
    let method = Item {
        access: PUBLIC_STATIC,
        name: class.pool.add_text("run")?,
        descriptor: class.pool.add_text(&format!("(L{owner};)V"))?,
        attributes: vec![attribute],
    };
    class.methods = vec![method];
    class.write()
}
