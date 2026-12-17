//! The default values a Kotlin constructor gives the parameters a caller left out. An object made
//! before a constructor parameter was added was made without it, so the default is the value it
//! would have had: a statement that reads the parameter can run on it with the default in its place.

use std::collections::BTreeMap;

use crate::jvm::classes::fields::bytecode::class_file::ClassFile;
use crate::jvm::classes::fields::bytecode::instructions::{
    decode, opcodes, parameters, width, Code, Instruction,
};
use crate::jvm::classes::fields::initial::{code_of, initializers};

/// The last parameter of the constructor Kotlin writes for default arguments.
const DEFAULT_MARKER: &str = "Lkotlin/jvm/internal/DefaultConstructorMarker;";
/// The instructions before a parameter's default: load the mask, push the parameter's bit, `iand`,
/// `ifeq` past the default.
const TEST_LENGTH: usize = 4;

/// A parameter's default: the instructions that push it, and the stack its constructor needed.
#[derive(Clone)]
pub(super) struct Default {
    pub(super) push: Vec<u8>,
    pub(super) max_stack: u16,
    /// The earlier parameters the default reads, which must be in their locals first.
    pub(super) reads: Vec<u16>,
}

/// Whether an instruction pushes a constant, with nothing to read (JVMS 6.5, `aconst_null` to `ldc2_w`).
const fn is_constant(opcode: u8) -> bool {
    opcode >= opcodes::ACONST_NULL && opcode <= opcodes::LDC2_W
}

const fn is_int_load(opcode: u8) -> bool {
    opcode == opcodes::ILOAD || (opcode >= opcodes::ILOAD_0 && opcode <= opcodes::ILOAD_3)
}

/// Whether an instruction may be part of a default moved out of its constructor: it writes no local
/// and reads none but an earlier parameter (never `this`), jumps nowhere and falls through.
fn is_movable(instruction: &Instruction<'_>, own_width: usize) -> bool {
    let (read, write) = instruction.locals();
    let is_parameter_read = read.is_none_or(|local| local > 0 && usize::from(local) <= own_width);
    let is_local_free = write.is_none() && is_parameter_read && instruction.opcode != opcodes::WIDE;
    let is_straight = instruction.targets().is_some_and(|found| found.is_empty());
    is_local_free && is_straight && !instruction.is_terminal()
}

/// The default that starts at `first`, the instruction after a mask test whose `ifeq` jumps to
/// `skipped`: every instruction up to a store that ends right at `skipped`.
fn default_at(
    instructions: &[Instruction<'_>],
    code: &Code,
    first: usize,
    (skipped, own_width): (usize, usize),
) -> Option<(u16, Default)> {
    let rest = instructions.get(first..)?;
    let store_at = rest.iter().position(|found| found.end() == skipped)?;
    let (expression, store) = rest.split_at(store_at);
    let local = store.first()?.locals().1?;
    let is_pure = !expression.is_empty()
        && expression
            .iter()
            .all(|instruction| is_movable(instruction, own_width));
    let start = expression.first()?.offset;
    let end = store.first()?.offset;
    let mut reads: Vec<u16> = expression
        .iter()
        .filter_map(|found| found.locals().0)
        .collect();
    reads.sort_unstable();
    reads.dedup();
    let default = Default {
        push: code.bytes.get(start..end)?.to_vec(),
        max_stack: code.max_stack,
        reads,
    };
    is_pure.then_some((local, default))
}

/// The default of each parameter of the constructor `descriptor` that Kotlin's default-arguments
/// constructor of `class` computes from nothing but constants and calls, as the instructions that
/// push it, by local.
pub(super) fn defaults(class: &ClassFile, descriptor: &str) -> BTreeMap<u16, Default> {
    let Some((own, _)) = parameters(descriptor) else {
        return BTreeMap::new();
    };
    let own_width: usize = own.iter().map(|parameter| width(parameter)).sum();
    let mut found = BTreeMap::new();
    let synthetic = initializers(class, false).filter(|method| {
        let Some((params, _)) = class
            .signature(method)
            .and_then(|(_, found)| parameters(found))
        else {
            return false;
        };
        params.last() == Some(&DEFAULT_MARKER)
            && params.len() > own.len()
            && params.get(..own.len()) == Some(own.as_slice())
    });
    for code in synthetic.filter_map(|method| code_of(class, method)) {
        let instructions = decode(&code.bytes).unwrap_or_default();
        for (i, window) in instructions.windows(TEST_LENGTH).enumerate() {
            let [mask, bit, and, skip] = window else {
                continue;
            };
            let is_test = is_int_load(mask.opcode)
                && is_constant(bit.opcode)
                && and.opcode == opcodes::IAND
                && skip.opcode == opcodes::IFEQ;
            let skipped = skip.targets().and_then(|targets| targets.first().copied());
            let Some(skipped) = skipped.filter(|_| is_test) else {
                continue;
            };
            let bounds = (skipped, own_width);
            let Some((local, default)) = default_at(&instructions, &code, i + TEST_LENGTH, bounds)
            else {
                continue;
            };
            let is_own = usize::from(local) <= own_width;
            if is_own {
                found.insert(local, default);
            }
        }
    }
    found
}
