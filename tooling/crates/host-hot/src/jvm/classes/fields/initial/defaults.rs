//! The default values a Kotlin constructor gives the parameters a caller left out. An object made
//! before a constructor parameter was added was made without it, so the default is the value it
//! would have had: a statement that reads the parameter can run on it with the default in its place.

use std::collections::BTreeMap;

use crate::jvm::classes::fields::bytecode::class_file::ClassFile;
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes, parameters, width};
use crate::jvm::classes::fields::initial::{code_of, initializers};

/// The last parameter of the constructor Kotlin writes for default arguments.
const DEFAULT_MARKER: &str = "Lkotlin/jvm/internal/DefaultConstructorMarker;";
/// The instructions that give one parameter its default: load the mask, push the parameter's bit,
/// `iand`, `ifeq` past the default, push the default, store it.
const DEFAULT_PATTERN: usize = 6;

/// Whether an instruction pushes a constant, with nothing to read (JVMS 6.5, `aconst_null` to `ldc2_w`).
const fn is_constant(opcode: u8) -> bool {
    opcode >= opcodes::ACONST_NULL && opcode <= opcodes::LDC2_W
}

const fn is_int_load(opcode: u8) -> bool {
    opcode == opcodes::ILOAD || (opcode >= opcodes::ILOAD_0 && opcode <= opcodes::ILOAD_3)
}

/// The constant default of each parameter of the constructor `descriptor` that Kotlin's
/// default-arguments constructor of `class` gives one, as the instruction that pushes it, by local.
pub(super) fn constant_defaults(class: &ClassFile, descriptor: &str) -> BTreeMap<u16, Vec<u8>> {
    let Some((own, _)) = parameters(descriptor) else {
        return BTreeMap::new();
    };
    let own_width: usize = own.iter().map(|parameter| width(parameter)).sum();
    initializers(class, false)
        .filter(|method| {
            let Some((params, _)) = class
                .signature(method)
                .and_then(|(_, found)| parameters(found))
            else {
                return false;
            };
            let is_default_of_own = params.last() == Some(&DEFAULT_MARKER)
                && params.len() > own.len()
                && params.get(..own.len()) == Some(own.as_slice());
            is_default_of_own
        })
        .filter_map(|method| code_of(class, method))
        .flat_map(|code| {
            let instructions = decode(&code.bytes).unwrap_or_default();
            instructions
                .windows(DEFAULT_PATTERN)
                .filter_map(|window| {
                    let [mask, bit, and, skip, push, store] = window else {
                        return None;
                    };
                    let is_default = is_int_load(mask.opcode)
                        && is_constant(bit.opcode)
                        && and.opcode == opcodes::IAND
                        && skip.opcode == opcodes::IFEQ
                        && is_constant(push.opcode);
                    let local = store.locals().1?;
                    let is_own = usize::from(local) <= own_width;
                    let mut bytes = vec![push.opcode];
                    bytes.extend(push.operands);
                    (is_default && is_own).then_some((local, bytes))
                })
                .collect::<Vec<_>>()
        })
        .collect()
}
