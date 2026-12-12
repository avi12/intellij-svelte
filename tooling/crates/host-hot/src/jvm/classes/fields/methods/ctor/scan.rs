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
    /// Whether the code before the call branches, as Kotlin's constructor of default arguments
    /// does: its stack map frames then go with that part.
    pub(super) is_branching_before: bool,
}

/// Reads where `code` of a constructor of `class` calls the superclass's constructor; nothing
/// when that cannot be moved: it has a handler before the call, or a branch that does not stay
/// before the load of the object.
pub(super) fn layout(class: &ClassFile, code: &Code, descriptor: &str) -> Option<Layout> {
    let instructions = decode(&code.bytes)?;
    let mut depths = Vec::with_capacity(instructions.len());
    let (mut depth, mut open) = (0, 0_usize);
    let mut position = None;
    let mut furthest = None;
    for (i, instruction) in instructions.iter().enumerate() {
        if instruction.is_terminal() {
            return None;
        }
        for target in instruction.targets()? {
            let is_backward = target <= instruction.offset;
            if is_backward {
                return None;
            }
            furthest = furthest.max(Some(target));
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
    let is_past_receiver = furthest.is_some_and(|target| target > receiver);
    if is_past_receiver {
        return None;
    }
    let is_branching_before = furthest.is_some();
    let layout = Layout {
        is_branching_before,
        receiver,
        call: call.offset,
        call_end: call.end(),
        is_delegating,
        parent_descriptor: called.descriptor.to_owned(),
    };
    are_frames_movable(class, code, descriptor, &layout).then_some(layout)
}

/// Whether no handler starts before the call, and the stack map frames are all after it, or all
/// belong to the branches before the load of the object.
fn are_frames_movable(class: &ClassFile, code: &Code, descriptor: &str, laid: &Layout) -> bool {
    let has_handler = code
        .handlers
        .iter()
        .any(|handler| usize::from(handler.start) < laid.call_end);
    if has_handler {
        return false;
    }
    let Some(table) = class.attribute(&code.attributes, "StackMapTable") else {
        return !laid.is_branching_before;
    };
    let read = frames::initial(descriptor, &|_| Some(class.this))
        .and_then(|start| frames::read(&table.body, &start));
    read.is_some_and(|found| {
        found.iter().all(|frame| {
            if laid.is_branching_before {
                frame.offset <= laid.receiver
            } else {
                frame.offset >= laid.call_end
            }
        })
    })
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
