//! Where a constructor starts its object, and which constructions a method makes.

use crate::jvm::classes::fields::bytecode::class_file::ClassFile;
use crate::jvm::classes::fields::bytecode::frames;
use crate::jvm::classes::fields::bytecode::instructions::{
    decode, opcodes, parameters, width, Code, Instruction,
};
use crate::jvm::classes::fields::methods::ctor::INITIALIZER;

/// Where the code of a constructor starts the object: the `aload_0` that begins the call of the
/// superclass's constructor, and the call.
#[derive(Debug, Clone)]
pub(super) struct Layout {
    pub(super) receiver: usize,
    pub(super) call: usize,
    pub(super) call_end: usize,
    /// Whether the call is of another constructor of the class.
    pub(super) is_delegating: bool,
    pub(super) parent_descriptor: String,
}

/// Reads where `code` of a constructor of `class` calls the superclass's constructor; nothing
/// when that cannot be moved: it calls another constructor of the class, or has a branch, a
/// handler or a stack map frame before the call.
pub(super) fn layout(class: &ClassFile, code: &Code, descriptor: &str) -> Option<Layout> {
    let instructions = decode(&code.bytes)?;
    let mut depths = Vec::with_capacity(instructions.len());
    let (mut depth, mut open) = (0, 0_usize);
    let mut position = None;
    for (i, instruction) in instructions.iter().enumerate() {
        let is_branching = instruction
            .targets()
            .is_none_or(|targets| !targets.is_empty());
        let is_stuck = is_branching || instruction.is_terminal();
        if is_stuck {
            return None;
        }
        depths.push(depth);
        match instruction.opcode {
            opcodes::NEW => open += 1,
            opcodes::INVOKESPECIAL => {
                let called = class.pool.reference(instruction.index()?)?;
                let is_initializer = called.name == INITIALIZER;
                if is_initializer {
                    let is_outermost = open == 0;
                    if is_outermost {
                        position = Some(i);
                        break;
                    }
                    open -= 1;
                }
            }
            _ => {}
        }
        depth = instruction.depth_after(depth, &class.pool)?;
    }
    let call = instructions.get(position?)?;
    let called = class.pool.reference(call.index()?)?;
    let parent = class.pool.class(class.parent)?;
    let is_delegating = class.name() == Some(called.owner);
    let is_unrelated = called.owner != parent && !is_delegating;
    if is_unrelated {
        return None;
    }
    let taken: usize = parameters(called.descriptor)?
        .0
        .into_iter()
        .map(width)
        .sum();
    let before = *depths.get(position?)?;
    let is_empty_below = before == taken + 1;
    let receiver = instructions
        .iter()
        .zip(&depths)
        .take(position?)
        .rfind(|(found, place)| found.opcode == opcodes::ALOAD_0 && **place == 0)
        .map(|(found, _)| found.offset)
        .filter(|_| is_empty_below)?;
    let layout = Layout {
        receiver,
        call: call.offset,
        call_end: call.end(),
        is_delegating,
        parent_descriptor: called.descriptor.to_owned(),
    };
    is_frameless_until(class, code, descriptor, layout.call_end).then_some(layout)
}

/// Whether no stack map frame or handler starts before `end`.
fn is_frameless_until(class: &ClassFile, code: &Code, descriptor: &str, end: usize) -> bool {
    let has_handler = code
        .handlers
        .iter()
        .any(|handler| usize::from(handler.start) < end);
    if has_handler {
        return false;
    }
    let Some(table) = class.attribute(&code.attributes, "StackMapTable") else {
        return true;
    };
    let read = frames::initial(descriptor, &|_| Some(class.this))
        .and_then(|start| frames::read(&table.body, &start));
    read.is_some_and(|found| found.iter().all(|frame| frame.offset >= end))
}

/// One `new C; dup; ..; invokespecial C.<init>` of a method.
#[derive(Debug)]
pub(super) struct Construction {
    pub(super) new: usize,
    pub(super) call: usize,
    pub(super) owner: String,
    pub(super) descriptor: String,
}

/// What a method constructs, and the constructors it calls on an object it did not make.
#[derive(Debug, Default)]
pub(super) struct Scan {
    pub(super) made: Vec<Construction>,
    /// With the offset of the call.
    pub(super) unpaired: Vec<((String, String), usize)>,
}

fn is_dup_after(instructions: &[Instruction<'_>], place: usize) -> bool {
    instructions
        .get(place + 1)
        .is_some_and(|next| next.opcode == opcodes::DUP)
}

pub(super) fn scan(class: &ClassFile, code: &Code) -> Option<Scan> {
    let instructions = decode(&code.bytes)?;
    let mut found = Scan::default();
    let mut open: Vec<(usize, String, bool)> = Vec::new();
    for (i, instruction) in instructions.iter().enumerate() {
        match instruction.opcode {
            opcodes::NEW => {
                let name = class.pool.class(instruction.index()?)?;
                open.push((
                    instruction.offset,
                    name.to_owned(),
                    is_dup_after(&instructions, i),
                ));
            }
            opcodes::INVOKESPECIAL => {
                let called = class.pool.reference(instruction.index()?)?;
                let is_other = called.name != INITIALIZER;
                if is_other {
                    continue;
                }
                let key = (called.owner.to_owned(), called.descriptor.to_owned());
                match open.pop() {
                    Some((new, name, true)) if name == called.owner => {
                        found.made.push(Construction {
                            new,
                            call: instruction.offset,
                            owner: key.0,
                            descriptor: key.1,
                        });
                    }
                    _ => found.unpaired.push((key, instruction.offset)),
                }
            }
            _ => {}
        }
    }
    Some(found)
}
