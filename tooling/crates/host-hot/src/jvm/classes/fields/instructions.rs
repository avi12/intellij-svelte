//! The instructions of a method, as far as moving a statement needs them: where each starts, where
//! it jumps, what it does to the stack and which local it uses.

use crate::jvm::classes::fields::class_file::{read_attributes, write_attributes, Attribute, Pool};
use crate::jvm::classes::parse::pool::Reader;

pub(super) mod opcodes {
    pub(crate) const ACONST_NULL: u8 = 0x01;
    pub(crate) const LDC_W: u8 = 0x13;
    pub(crate) const ILOAD: u8 = 0x15;
    pub(crate) const ALOAD: u8 = 0x19;
    pub(crate) const ILOAD_0: u8 = 0x1a;
    pub(crate) const ILOAD_1: u8 = 0x1b;
    pub(crate) const LLOAD_1: u8 = 0x1f;
    pub(crate) const FLOAD_1: u8 = 0x23;
    pub(crate) const DLOAD_1: u8 = 0x27;
    pub(crate) const ALOAD_0: u8 = 0x2a;
    pub(crate) const ALOAD_1: u8 = 0x2b;
    pub(crate) const ISTORE: u8 = 0x36;
    pub(crate) const ASTORE: u8 = 0x3a;
    pub(crate) const ISTORE_0: u8 = 0x3b;
    pub(crate) const ASTORE_3: u8 = 0x4e;
    pub(crate) const DUP: u8 = 0x59;
    pub(crate) const I2L: u8 = 0x85;
    pub(crate) const L2I: u8 = 0x88;
    pub(crate) const IINC: u8 = 0x84;
    pub(crate) const GOTO: u8 = 0xa7;
    pub(crate) const RET: u8 = 0xa9;
    pub(crate) const TABLESWITCH: u8 = 0xaa;
    pub(crate) const LOOKUPSWITCH: u8 = 0xab;
    pub(crate) const IRETURN: u8 = 0xac;
    pub(crate) const LRETURN: u8 = 0xad;
    pub(crate) const FRETURN: u8 = 0xae;
    pub(crate) const DRETURN: u8 = 0xaf;
    pub(crate) const ARETURN: u8 = 0xb0;
    pub(crate) const RETURN: u8 = 0xb1;
    pub(crate) const GETSTATIC: u8 = 0xb2;
    pub(crate) const PUTSTATIC: u8 = 0xb3;
    pub(crate) const GETFIELD: u8 = 0xb4;
    pub(crate) const PUTFIELD: u8 = 0xb5;
    pub(crate) const INVOKEVIRTUAL: u8 = 0xb6;
    pub(crate) const INVOKESPECIAL: u8 = 0xb7;
    pub(crate) const INVOKESTATIC: u8 = 0xb8;
    pub(crate) const INVOKEINTERFACE: u8 = 0xb9;
    pub(crate) const INVOKEDYNAMIC: u8 = 0xba;
    pub(crate) const NEW: u8 = 0xbb;
    pub(crate) const ATHROW: u8 = 0xbf;
    pub(crate) const CHECKCAST: u8 = 0xc0;
    pub(crate) const WIDE: u8 = 0xc4;
    pub(crate) const MULTIANEWARRAY: u8 = 0xc5;
    pub(crate) const GOTO_W: u8 = 0xc8;
    pub(crate) const JSR_W: u8 = 0xc9;
    pub(crate) const NOP: u8 = 0x00;
}

#[derive(Debug, Clone, Copy)]
pub(super) struct Instruction<'a> {
    pub(super) offset: usize,
    pub(super) opcode: u8,
    /// The bytes after the opcode.
    pub(super) operands: &'a [u8],
}

#[derive(Debug, Clone, Copy)]
pub(super) struct Handler {
    pub(super) start: u16,
    pub(super) end: u16,
    pub(super) target: u16,
    pub(super) catch: u16,
}

/// The `Code` attribute of a method.
#[derive(Debug, Clone)]
pub(super) struct Code {
    pub(super) max_stack: u16,
    pub(super) max_locals: u16,
    pub(super) bytes: Vec<u8>,
    pub(super) handlers: Vec<Handler>,
    pub(super) attributes: Vec<Attribute>,
}

impl Code {
    pub(super) fn read(body: &[u8]) -> Option<Self> {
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

    pub(super) fn write(&self) -> Option<Vec<u8>> {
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
    3 - offset % 4
}

fn switch_length(bytes: &[u8], offset: usize, opcode: u8) -> Option<usize> {
    let base = offset + 1 + padding(offset);
    let words = if opcode == opcodes::TABLESWITCH {
        let (low, high) = (int_at(bytes, base + 4)?, int_at(bytes, base + 8)?);
        3 + usize::try_from(high.checked_sub(low)?.checked_add(1)?).ok()?
    } else {
        2 + 2 * usize::try_from(int_at(bytes, base + 4)?).ok()?
    };
    Some(base - offset + 4 * words)
}

/// The length of the instruction at `offset`, with its opcode (JVMS 6.5).
fn length(bytes: &[u8], offset: usize) -> Option<usize> {
    let opcode = *bytes.get(offset)?;
    Some(match opcode {
        opcodes::TABLESWITCH | opcodes::LOOKUPSWITCH => switch_length(bytes, offset, opcode)?,
        opcodes::WIDE if bytes.get(offset + 1) == Some(&opcodes::IINC) => 6,
        opcodes::WIDE => 4,
        0x10 | 0x12 | 0x15..=0x19 | 0x36..=0x3a | opcodes::RET | 0xbc => 2,
        0x11
        | 0x13
        | 0x14
        | opcodes::IINC
        | 0x99..=0xa8
        | 0xb2..=0xb8
        | opcodes::NEW
        | 0xbd
        | opcodes::CHECKCAST
        | 0xc1
        | 0xc6
        | 0xc7 => 3,
        opcodes::MULTIANEWARRAY => 4,
        opcodes::INVOKEINTERFACE | opcodes::INVOKEDYNAMIC | opcodes::GOTO_W | opcodes::JSR_W => 5,
        _ => 1,
    })
}

/// Every instruction, in order.
pub(super) fn decode(bytes: &[u8]) -> Option<Vec<Instruction<'_>>> {
    let mut found = Vec::new();
    let mut offset = 0;
    while offset < bytes.len() {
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
pub(super) fn width(descriptor: &str) -> usize {
    match descriptor.bytes().next() {
        Some(b'V') | None => 0,
        Some(b'J' | b'D') => 2,
        Some(_) => 1,
    }
}

/// The parameters of a method descriptor, one text each, and its return type.
pub(super) fn parameters(descriptor: &str) -> Option<(Vec<&str>, &str)> {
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

/// The slots an instruction whose effect its opcode alone says takes and puts.
const fn fixed(opcode: u8) -> (usize, usize) {
    match opcode {
        0x01..=0x08
        | 0x0b..=0x0d
        | 0x10..=0x13
        | 0x15
        | 0x17
        | 0x19
        | 0x1a..=0x1d
        | 0x22..=0x25
        | 0x2a..=0x2d
        | 0xa8
        | opcodes::NEW => (0, 1),
        0x09 | 0x0a | 0x0e | 0x0f | 0x14 | 0x16 | 0x18 | 0x1e..=0x21 | 0x26..=0x29 => (0, 2),
        0x36
        | 0x38
        | 0x3a
        | 0x3b..=0x3e
        | 0x43..=0x46
        | 0x4b..=0x4e
        | 0x57
        | 0x99..=0x9e
        | opcodes::TABLESWITCH
        | opcodes::LOOKUPSWITCH
        | 0xac
        | 0xae
        | 0xb0
        | opcodes::ATHROW
        | 0xc2
        | 0xc3
        | 0xc6
        | 0xc7 => (1, 0),
        0x37 | 0x39 | 0x3f..=0x42 | 0x47..=0x4a | 0x58 | 0x9f..=0xa6 | 0xad | 0xaf => (2, 0),
        0x4f | 0x51 | 0x53..=0x56 => (3, 0),
        0x50 | 0x52 => (4, 0),
        0x2e
        | 0x30
        | 0x32..=0x35
        | 0x60
        | 0x62
        | 0x64
        | 0x66
        | 0x68
        | 0x6a
        | 0x6c
        | 0x6e
        | 0x70
        | 0x72
        | 0x78
        | 0x7a
        | 0x7c
        | 0x7e
        | 0x80
        | 0x82
        | 0x88
        | 0x89
        | 0x8e
        | 0x90
        | 0x95
        | 0x96 => (2, 1),
        0x2f | 0x31 => (2, 2),
        0x59 | 0x85 | 0x87 | 0x8c | 0x8d => (1, 2),
        0x5a => (2, 3),
        0x5b => (3, 4),
        0x5c => (2, 4),
        0x5d => (3, 5),
        0x5e => (4, 6),
        0x79 | 0x7b | 0x7d => (3, 2),
        0x61 | 0x63 | 0x65 | 0x67 | 0x69 | 0x6b | 0x6d | 0x6f | 0x71 | 0x73 | 0x7f | 0x81
        | 0x83 => (4, 2),
        0x94 | 0x97 | 0x98 => (4, 1),
        _ => (0, 0),
    }
}

impl Instruction<'_> {
    /// The first two operand bytes, which index the pool.
    pub(super) fn index(&self) -> Option<u16> {
        Reader(self.operands).short()
    }

    pub(super) fn end(&self) -> usize {
        self.offset + 1 + self.operands.len()
    }

    /// Whether control never reaches the next instruction.
    pub(super) fn is_terminal(&self) -> bool {
        matches!(
            self.opcode,
            opcodes::GOTO | opcodes::TABLESWITCH | opcodes::LOOKUPSWITCH | 0xac
                ..=0xb1 | opcodes::ATHROW | opcodes::GOTO_W
        )
    }

    fn switch_targets(&self) -> Option<Vec<i32>> {
        let base = padding(self.offset);
        let mut targets = vec![int_at(self.operands, base)?];
        let is_table = self.opcode == opcodes::TABLESWITCH;
        let (first, step) = if is_table { (12, 4) } else { (12, 8) };
        let mut position = base + first;
        while let Some(target) = int_at(self.operands, position) {
            targets.push(target);
            position += step;
        }
        Some(targets)
    }

    /// The offsets this instruction can jump to.
    pub(super) fn targets(&self) -> Option<Vec<usize>> {
        let relative = match self.opcode {
            0x99..=0xa8 | 0xc6 | 0xc7 => {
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
    pub(super) fn locals(&self) -> (Option<u16>, Option<u16>) {
        let is_wide = self.opcode == opcodes::WIDE;
        let (opcode, operand) = if is_wide {
            let inner = self.operands.first().copied().unwrap_or_default();
            let index = self
                .operands
                .get(1..3)
                .and_then(|found| Reader(found).short());
            (inner, index)
        } else {
            (self.opcode, self.operands.first().copied().map(u16::from))
        };
        match opcode {
            opcodes::IINC => (operand, operand),
            opcodes::ILOAD..=opcodes::ALOAD | opcodes::RET => (operand, None),
            opcodes::ILOAD_0..=0x2d => (Some(u16::from((opcode - opcodes::ILOAD_0) % 4)), None),
            opcodes::ISTORE..=opcodes::ASTORE => (None, operand),
            opcodes::ISTORE_0..=opcodes::ASTORE_3 => {
                (None, Some(u16::from((opcode - opcodes::ISTORE_0) % 4)))
            }
            _ => (None, None),
        }
    }

    fn invoked(&self, pool: &Pool) -> Option<(usize, usize)> {
        let index = self.index()?;
        let descriptor = if self.opcode == opcodes::INVOKEDYNAMIC {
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
            0xb6..=opcodes::INVOKEDYNAMIC => self.invoked(pool)?,
            opcodes::MULTIANEWARRAY => (usize::from(*self.operands.get(2)?), 1),
            opcodes::WIDE => fixed(*self.operands.first()?),
            other => fixed(other),
        })
    }

    /// The depth of the stack after this, from the depth before it.
    pub(super) fn depth_after(&self, before: usize, pool: &Pool) -> Option<usize> {
        let (popped, pushed) = self.effect(pool)?;
        Some(before.checked_sub(popped)? + pushed)
    }
}
