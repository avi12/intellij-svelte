//! The instructions of a method, as far as moving a statement needs them: where each starts, where
//! it jumps, what it does to the stack and which local it uses.

use crate::jvm::classes::fields::bytecode::class_file::{
    read_attributes, write_attributes, Attribute, Pool,
};
use crate::jvm::classes::fields::bytecode::instructions::stack::fixed;
use crate::jvm::classes::parse::pool::Reader;

pub(in crate::jvm::classes::fields) mod opcodes;
mod stack;

/// The bytes of one operand of a switch.
const WORD: usize = size_of::<i32>();
/// The words of a table switch before its cases: where it goes by default, then the lowest and
/// highest case.
const TABLE_HEADER: usize = 3;
/// The lengths of instructions, with the opcode.
const INDEXED: usize = 3;
const WIDE_LENGTH: usize = 4;
const ARRAY_OF_ARRAYS: usize = 4;
const LONG_CALL: usize = 5;
const WIDE_INCREMENT: usize = 6;
/// The one-byte forms each kind of load and store has, for the first locals.
const SHORT_FORMS: u8 = 4;

#[derive(Debug, Clone, Copy)]
pub(in crate::jvm::classes::fields) struct Instruction<'a> {
    pub(in crate::jvm::classes::fields) offset: usize,
    pub(in crate::jvm::classes::fields) opcode: u8,
    /// The bytes after the opcode.
    pub(in crate::jvm::classes::fields) operands: &'a [u8],
}

#[derive(Debug, Clone, Copy)]
pub(in crate::jvm::classes::fields) struct Handler {
    pub(in crate::jvm::classes::fields) start: u16,
    pub(in crate::jvm::classes::fields) end: u16,
    pub(in crate::jvm::classes::fields) target: u16,
    pub(in crate::jvm::classes::fields) catch: u16,
}

/// The `Code` attribute of a method.
#[derive(Debug, Clone)]
pub(in crate::jvm::classes::fields) struct Code {
    pub(in crate::jvm::classes::fields) max_stack: u16,
    pub(in crate::jvm::classes::fields) max_locals: u16,
    pub(in crate::jvm::classes::fields) bytes: Vec<u8>,
    pub(in crate::jvm::classes::fields) handlers: Vec<Handler>,
    pub(in crate::jvm::classes::fields) attributes: Vec<Attribute>,
}

impl Code {
    pub(in crate::jvm::classes::fields) fn read(body: &[u8]) -> Option<Self> {
        let mut reader = Reader(body);
        let (max_stack, max_locals) = (reader.short()?, reader.short()?);
        let length = usize::try_from(reader.int()?).ok()?;
        let bytes = reader.take(length)?.to_vec();
        let handlers = (0..reader.short()?)
            .map(|_| {
                Some(Handler {
                    start: reader.short()?,
                    end: reader.short()?,
                    target: reader.short()?,
                    catch: reader.short()?,
                })
            })
            .collect::<Option<_>>()?;
        Some(Self {
            max_stack,
            max_locals,
            bytes,
            handlers,
            attributes: read_attributes(&mut reader)?,
        })
    }

    pub(in crate::jvm::classes::fields) fn write(&self) -> Option<Vec<u8>> {
        let mut out = self.max_stack.to_be_bytes().to_vec();
        out.extend(self.max_locals.to_be_bytes());
        out.extend(u32::try_from(self.bytes.len()).ok()?.to_be_bytes());
        out.extend(&self.bytes);
        out.extend(u16::try_from(self.handlers.len()).ok()?.to_be_bytes());
        for handler in &self.handlers {
            for value in [handler.start, handler.end, handler.target, handler.catch] {
                out.extend(value.to_be_bytes());
            }
        }
        write_attributes(&self.attributes, &mut out)?;
        Some(out)
    }
}

fn int_at(bytes: &[u8], offset: usize) -> Option<i32> {
    let found = bytes.get(offset..offset.checked_add(size_of::<i32>())?)?;
    found.try_into().ok().map(i32::from_be_bytes)
}

/// The bytes of a switch before its first four-byte operand.
fn padding(offset: usize) -> usize {
    WORD - 1 - offset % WORD
}

fn switch_length(bytes: &[u8], offset: usize, opcode: u8) -> Option<usize> {
    let base = offset + 1 + padding(offset);
    let is_table = opcode == opcodes::TABLESWITCH;
    let words = if is_table {
        let (low, high) = (int_at(bytes, base + WORD)?, int_at(bytes, base + 2 * WORD)?);
        TABLE_HEADER + usize::try_from(high.checked_sub(low)?.checked_add(1)?).ok()?
    } else {
        2 + 2 * usize::try_from(int_at(bytes, base + WORD)?).ok()?
    };
    Some(base - offset + WORD * words)
}

/// The length of the instruction at `offset`, with its opcode (JVMS 6.5).
fn length(bytes: &[u8], offset: usize) -> Option<usize> {
    let opcode = *bytes.get(offset)?;
    Some(match opcode {
        opcodes::TABLESWITCH | opcodes::LOOKUPSWITCH => switch_length(bytes, offset, opcode)?,
        opcodes::WIDE if bytes.get(offset + 1) == Some(&opcodes::IINC) => WIDE_INCREMENT,
        opcodes::WIDE => WIDE_LENGTH,
        opcodes::BIPUSH
        | opcodes::LDC
        | opcodes::ILOAD..=opcodes::ALOAD
        | opcodes::ISTORE..=opcodes::ASTORE
        | opcodes::RET
        | opcodes::NEWARRAY => 2,
        opcodes::SIPUSH
        | opcodes::LDC_W
        | opcodes::LDC2_W
        | opcodes::IINC
        | opcodes::IFEQ..=opcodes::JSR
        | opcodes::GETSTATIC..=opcodes::INVOKESTATIC
        | opcodes::NEW
        | opcodes::ANEWARRAY
        | opcodes::CHECKCAST
        | opcodes::INSTANCEOF
        | opcodes::IFNULL
        | opcodes::IFNONNULL => INDEXED,
        opcodes::MULTIANEWARRAY => ARRAY_OF_ARRAYS,
        opcodes::INVOKEINTERFACE | opcodes::INVOKEDYNAMIC | opcodes::GOTO_W | opcodes::JSR_W => {
            LONG_CALL
        }
        _ => 1,
    })
}

/// Every instruction, in order.
pub(in crate::jvm::classes::fields) fn decode(bytes: &[u8]) -> Option<Vec<Instruction<'_>>> {
    let mut found = Vec::new();
    let mut offset = 0;
    loop {
        let is_done = offset >= bytes.len();
        if is_done {
            break;
        }
        let next = offset + length(bytes, offset)?;
        found.push(Instruction {
            offset,
            opcode: *bytes.get(offset)?,
            operands: bytes.get(offset + 1..next)?,
        });
        offset = next;
    }
    Some(found)
}

/// The slots a type takes.
pub(in crate::jvm::classes::fields) fn width(descriptor: &str) -> usize {
    match descriptor.bytes().next() {
        Some(b'V') | None => 0,
        Some(b'J' | b'D') => 2,
        Some(_) => 1,
    }
}

/// The parameters of a method descriptor, one text each, and its return type.
pub(in crate::jvm::classes::fields) fn parameters(descriptor: &str) -> Option<(Vec<&str>, &str)> {
    let (mut rest, returned) = descriptor.strip_prefix('(')?.split_once(')')?;
    let mut found = Vec::new();
    while !rest.is_empty() {
        let dimensions = rest.len() - rest.trim_start_matches('[').len();
        let is_object = rest.get(dimensions..)?.starts_with('L');
        let end = if is_object {
            rest.find(';')? + 1
        } else {
            dimensions + 1
        };
        let (parameter, after) = rest.split_at_checked(end)?;
        found.push(parameter);
        rest = after;
    }
    Some((found, returned))
}

impl Instruction<'_> {
    /// The first two operand bytes, which index the pool.
    pub(in crate::jvm::classes::fields) fn index(&self) -> Option<u16> {
        Reader(self.operands).short()
    }

    pub(in crate::jvm::classes::fields) fn end(&self) -> usize {
        self.offset + 1 + self.operands.len()
    }

    /// Whether control never reaches the next instruction.
    pub(in crate::jvm::classes::fields) fn is_terminal(&self) -> bool {
        matches!(
            self.opcode,
            opcodes::GOTO | opcodes::TABLESWITCH | opcodes::LOOKUPSWITCH | opcodes::IRETURN
                ..=opcodes::RETURN | opcodes::ATHROW | opcodes::GOTO_W
        )
    }

    fn switch_targets(&self) -> Option<Vec<i32>> {
        let base = padding(self.offset);
        let mut targets = vec![int_at(self.operands, base)?];
        let is_table = self.opcode == opcodes::TABLESWITCH;
        let step = if is_table { WORD } else { 2 * WORD };
        let mut position = base + TABLE_HEADER * WORD;
        while let Some(target) = int_at(self.operands, position) {
            targets.push(target);
            position += step;
        }
        Some(targets)
    }

    /// The offsets this instruction can jump to.
    pub(in crate::jvm::classes::fields) fn targets(&self) -> Option<Vec<usize>> {
        let relative = match self.opcode {
            opcodes::IFEQ..=opcodes::JSR | opcodes::IFNULL | opcodes::IFNONNULL => {
                let found = self.operands.try_into().ok().map(i16::from_be_bytes)?;
                vec![i32::from(found)]
            }
            opcodes::GOTO_W | opcodes::JSR_W => vec![int_at(self.operands, 0)?],
            opcodes::TABLESWITCH | opcodes::LOOKUPSWITCH => self.switch_targets()?,
            _ => Vec::new(),
        };
        relative
            .into_iter()
            .map(|jump| self.offset.checked_add_signed(isize::try_from(jump).ok()?))
            .collect()
    }

    /// The local this reads, and the one it writes.
    pub(in crate::jvm::classes::fields) fn locals(&self) -> (Option<u16>, Option<u16>) {
        let is_wide = self.opcode == opcodes::WIDE;
        let (opcode, operand) = if is_wide {
            let inner = self.operands.first().copied().unwrap_or_default();
            let index = self
                .operands
                .get(1..INDEXED)
                .and_then(|found| Reader(found).short());
            (inner, index)
        } else {
            (self.opcode, self.operands.first().copied().map(u16::from))
        };
        match opcode {
            opcodes::IINC => (operand, operand),
            opcodes::ILOAD..=opcodes::ALOAD | opcodes::RET => (operand, None),
            opcodes::ILOAD_0..=opcodes::ALOAD_3 => (
                Some(u16::from((opcode - opcodes::ILOAD_0) % SHORT_FORMS)),
                None,
            ),
            opcodes::ISTORE..=opcodes::ASTORE => (None, operand),
            opcodes::ISTORE_0..=opcodes::ASTORE_3 => (
                None,
                Some(u16::from((opcode - opcodes::ISTORE_0) % SHORT_FORMS)),
            ),
            _ => (None, None),
        }
    }

    fn invoked(&self, pool: &Pool) -> Option<(usize, usize)> {
        let index = self.index()?;
        let is_dynamic = self.opcode == opcodes::INVOKEDYNAMIC;
        let descriptor = if is_dynamic {
            pool.dynamic_descriptor(index)?
        } else {
            pool.reference(index)?.descriptor
        };
        let (taken, returned) = parameters(descriptor)?;
        let has_receiver = !matches!(self.opcode, opcodes::INVOKESTATIC | opcodes::INVOKEDYNAMIC);
        let popped: usize = taken.into_iter().map(width).sum();
        Some((popped + usize::from(has_receiver), width(returned)))
    }

    /// The slots this takes from the stack and the slots it puts there.
    fn effect(&self, pool: &Pool) -> Option<(usize, usize)> {
        let field = || Some(width(pool.reference(self.index()?)?.descriptor));
        Some(match self.opcode {
            opcodes::GETSTATIC => (0, field()?),
            opcodes::PUTSTATIC => (field()?, 0),
            opcodes::GETFIELD => (1, field()?),
            opcodes::PUTFIELD => (field()? + 1, 0),
            opcodes::INVOKEVIRTUAL..=opcodes::INVOKEDYNAMIC => self.invoked(pool)?,
            opcodes::MULTIANEWARRAY => (usize::from(*self.operands.get(2)?), 1),
            opcodes::WIDE => fixed(*self.operands.first()?),
            other => fixed(other),
        })
    }

    /// The depth of the stack after this, from the depth before it.
    pub(in crate::jvm::classes::fields) fn depth_after(
        &self,
        before: usize,
        pool: &Pool,
    ) -> Option<usize> {
        let (popped, pushed) = self.effect(pool)?;
        Some(before.checked_sub(popped)? + pushed)
    }
}
