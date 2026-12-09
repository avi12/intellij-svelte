//! The statements of a constructor that only do something: they store no field and branch nowhere,
//! so one the build adds can be run on the objects that live, and a build's copy can stand in the
//! place of one that already moved.

use crate::jvm::classes::fields::bytecode::class_file::{Item, Reference};
use crate::jvm::classes::fields::bytecode::instructions::{opcodes, Code, Instruction};
use crate::jvm::classes::fields::initial::slice::{constructor_of, Constructor, Statement};
use crate::jvm::classes::fields::initial::{after_super, is_store, Wanted};

/// The room the call that takes a statement's place needs: `aload_0` and an `invokestatic`.
pub(in crate::jvm::classes::fields) const STUB_LENGTH: usize = 4;

const FNV_BASIS: u64 = 0xcbf2_9ce4_8422_2325;
const FNV_PRIME: u64 = 0x0100_0000_01b3;
/// The operand bytes after the pool index of an instruction that has one.
const AFTER_INDEX: usize = 2;

pub(in crate::jvm::classes::fields) struct Effect {
    pub(in crate::jvm::classes::fields) start: usize,
    pub(in crate::jvm::classes::fields) end: usize,
    /// Of what the instructions say, so that a build of the same statement has the same one.
    pub(in crate::jvm::classes::fields) hash: u64,
    /// Whether it gives a field of its class a value, which is that field's own to move.
    pub(in crate::jvm::classes::fields) is_store: bool,
    /// The statement as `build` moves it, or why it cannot be.
    pub(in crate::jvm::classes::fields) statement: Result<Statement, String>,
}

fn has_pool_index(opcode: u8) -> bool {
    matches!(
        opcode,
        opcodes::LDC_W
            | opcodes::LDC2_W
            | opcodes::NEW
            | opcodes::ANEWARRAY
            | opcodes::CHECKCAST
            | opcodes::INSTANCEOF
            | opcodes::MULTIANEWARRAY
    ) || (opcodes::GETSTATIC..=opcodes::INVOKEDYNAMIC).contains(&opcode)
}

/// A statement's instructions as text that does not depend on where the build put each constant.
fn canonical(wanted: &Wanted<'_>, instructions: &[Instruction<'_>]) -> u64 {
    let pool = &wanted.class.pool;
    let mut hash = FNV_BASIS;
    let mut feed = |bytes: &[u8]| {
        for byte in bytes {
            hash = (hash ^ u64::from(*byte)).wrapping_mul(FNV_PRIME);
        }
    };
    for instruction in instructions {
        feed(&[instruction.opcode]);
        let is_short = instruction.opcode == opcodes::LDC;
        let index = if is_short {
            instruction.operands.first().map(|byte| u16::from(*byte))
        } else {
            has_pool_index(instruction.opcode)
                .then(|| instruction.index())
                .flatten()
        };
        let Some(described) = index.and_then(|found| pool.describe(found)) else {
            feed(instruction.operands);
            continue;
        };
        feed(described.as_bytes());
        let rest = instruction.operands.get(AFTER_INDEX..).unwrap_or_default();
        feed(rest);
    }
    hash
}

/// Whether the instruction leaves the statement a straight run that touches no local.
fn is_straight(instruction: &Instruction<'_>) -> bool {
    let is_jump = instruction.targets().is_none_or(|found| !found.is_empty());
    !is_jump && !instruction.is_terminal() && instruction.locals().1.is_none()
}

/// Whether the constructor starts by calling another of its class, which then does the work.
fn delegates(wanted: &Wanted<'_>, constructor: &Constructor<'_>, first: usize) -> bool {
    let call = first
        .checked_sub(1)
        .and_then(|before| constructor.instructions.get(before));
    let called = call
        .and_then(Instruction::index)
        .and_then(|index| wanted.class.pool.reference(index));
    called.is_some_and(|Reference { owner, .. }| Some(owner) == wanted.class.name())
}

fn overlaps_a_handler(code: &Code, start: usize, end: usize) -> bool {
    code.handlers.iter().any(|handler| {
        let (from, to) = (usize::from(handler.start), usize::from(handler.end));
        let target = usize::from(handler.target);
        (from < end && to > start) || (start..end).contains(&target)
    })
}

/// The statements `method` runs after its call of `super`, one for each point at which its stack
/// is empty, that only do something.
pub(in crate::jvm::classes::fields) fn effects(
    wanted: &Wanted<'_>,
    method: &Item,
    code: &Code,
) -> Vec<Effect> {
    let Ok(constructor) = constructor_of(wanted, method, code) else {
        return Vec::new();
    };
    let Some(first) = after_super(wanted.class, &constructor.instructions) else {
        return Vec::new();
    };
    if delegates(wanted, &constructor, first) {
        return Vec::new();
    }
    let mut found = Vec::new();
    let mut start = first;
    let mut is_plain = true;
    for (i_instruction, instruction) in constructor.instructions.iter().enumerate().skip(first) {
        let depth = constructor.depths.get(i_instruction).copied();
        let is_start = depth == Some(0);
        if is_start {
            start = i_instruction;
            is_plain = true;
        }
        let is_jumped_to = constructor
            .frames
            .iter()
            .any(|frame| frame.offset == instruction.offset);
        is_plain &= is_straight(instruction) && (is_start || !is_jumped_to);
        let is_end = constructor
            .depths
            .get(i_instruction + 1)
            .is_none_or(|next| *next == 0);
        if !is_end {
            continue;
        }
        let Some(run) = constructor.instructions.get(start..=i_instruction) else {
            continue;
        };
        let (Some(head), Some(last)) = (run.first(), run.last()) else {
            continue;
        };
        let (from, to) = (head.offset, last.end());
        let is_movable = is_plain && !overlaps_a_handler(code, from, to);
        if is_movable {
            let is_stored = run
                .iter()
                .any(|part| wanted.stores.iter().any(|&index| is_store(part, index)));
            found.push(Effect {
                start: from,
                end: to,
                hash: canonical(wanted, run),
                is_store: is_stored,
                statement: constructor.restored(run).map(|prologue| Statement {
                    start: from,
                    end: to,
                    prologue,
                    frames: constructor.frames.clone(),
                }),
            });
        }
    }
    found
}
