//! Moves the statement of a constructor that gives a field its first value into a class of its
//! own, which the runtime runs on an object made before the field was there. The class is a hidden
//! nest mate of the field's, so the statement may use whatever the constructor could.

mod build;
mod effects;
mod slice;

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;

pub(super) use effects::{effects, Effect, STUB_LENGTH};
pub(super) use slice::after_super;
pub(in crate::jvm::classes::fields) use slice::Statement;

use crate::jvm::classes::fields::bytecode::class_file::{ClassFile, Item};
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes, Code, Instruction};

/// The longest text a constant holds.
const PAYLOAD_LIMIT: usize = 65_535;

/// The field whose first value is wanted, and what the statement may be given back.
pub(super) struct Wanted<'a> {
    /// Whether the field is static, whose value `<clinit>` gives rather than a constructor.
    pub(super) is_static: bool,
    /// The class with its code already rewritten.
    pub(super) class: &'a ClassFile,
    /// The pool index the rewritten code stores the field through.
    pub(super) setter: u16,
    /// Every index through which the class stores any of its fields.
    pub(super) stores: &'a [u16],
    /// What reads back the value a constructor parameter was kept in, by the index it is stored
    /// through: the instruction that follows `aload_0`.
    pub(super) kept: &'a dyn Fn(u16) -> Option<[u8; 3]>,
}

fn is_store(instruction: &Instruction<'_>, index: u16) -> bool {
    let is_storing = matches!(
        instruction.opcode,
        opcodes::INVOKESTATIC | opcodes::PUTFIELD
    );
    is_storing && instruction.index() == Some(index)
}

/// The methods that give fields their first values: the constructors, or the class initializer.
fn initializers(class: &ClassFile, is_static: bool) -> impl Iterator<Item = &Item> {
    let wanted = if is_static { "<clinit>" } else { "<init>" };
    class.methods.iter().filter(move |method| {
        class
            .signature(method)
            .is_some_and(|found| found.0 == wanted)
    })
}

pub(super) fn code_of(class: &ClassFile, method: &Item) -> Option<Code> {
    let attribute = class.attribute(&method.attributes, "Code")?;
    Code::read(&attribute.body)
}

/// How often a constructor stores the field.
fn stored(code: &Code, setter: u16) -> usize {
    let instructions = decode(&code.bytes).unwrap_or_default();
    instructions
        .iter()
        .filter(|found| is_store(found, setter))
        .count()
}

/// The first value of the field as the runtime takes it; nothing when no constructor gives one, and
/// why it cannot be moved otherwise.
pub(super) fn initial_value(wanted: &Wanted<'_>) -> Result<Option<String>, String> {
    let unreadable = || "has a constructor that cannot be read".to_owned();
    let mut found: Option<Vec<u8>> = None;
    for method in initializers(wanted.class, wanted.is_static) {
        let code = code_of(wanted.class, method).ok_or_else(unreadable)?;
        let count = stored(&code, wanted.setter);
        match count {
            0 => continue,
            1 => {}
            _ => return Err("is assigned more than once in a constructor".to_owned()),
        }
        let statement = slice::statement(wanted, method, &code)?;
        let built = build::class_of(wanted, &code, &statement).ok_or_else(unreadable)?;
        let is_other = found.as_ref().is_some_and(|before| *before != built);
        if is_other {
            return Err("is given different values by different constructors".to_owned());
        }
        found = Some(built);
    }
    let payload = found.map(|bytes| STANDARD.encode(bytes));
    let is_too_long = payload
        .as_ref()
        .is_some_and(|text| text.len() > PAYLOAD_LIMIT);
    if is_too_long {
        return Err("has an initial value too large to move".to_owned());
    }
    Ok(payload)
}

/// The class that runs `statement` once for one object, as the runtime takes it.
pub(super) fn payload(wanted: &Wanted<'_>, code: &Code, statement: &Statement) -> Option<String> {
    let text = STANDARD.encode(build::class_of(wanted, code, statement)?);
    (text.len() <= PAYLOAD_LIMIT).then_some(text)
}

/// Whether `why`, as `initial_value` gives it, is that a constructor parameter no field kept is
/// read: a living object never had it, so the value cannot be made, only left at the default.
pub(super) fn is_missing_parameter(why: &str) -> bool {
    why.starts_with(slice::NEEDS_PARAMETER)
}
