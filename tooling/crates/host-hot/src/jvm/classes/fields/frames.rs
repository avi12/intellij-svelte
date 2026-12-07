//! The stack map of a method, as whole frames rather than as each differs from the one before.

use crate::jvm::classes::fields::instructions::parameters;
use crate::jvm::classes::parse::pool::Reader;

const SAME_LIMIT: u8 = 63;
const SAME_ONE_LIMIT: u8 = 127;
const SAME_ONE_EXTENDED: u8 = 247;
const CHOP_LIMIT: u8 = 250;
const SAME_EXTENDED: u8 = 251;
const APPEND_LIMIT: u8 = 254;
const FULL: u8 = 255;

/// What a local or a stack place holds (JVMS 4.7.4).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Type {
    Top,
    /// The tags 1, 2, 5 and 6.
    Simple(u8),
    Wide(u8),
    Object(u16),
    /// The offset of the `new` that made it.
    Uninitialized(u16),
}

impl Type {
    pub(super) const fn slots(self) -> usize {
        match self {
            Self::Wide(_) => 2,
            _ => 1,
        }
    }

    fn read(reader: &mut Reader<'_>) -> Option<Self> {
        Some(match reader.byte()? {
            0 => Self::Top,
            tag @ (1 | 2 | 5 | 6) => Self::Simple(tag),
            tag @ (3 | 4) => Self::Wide(tag),
            7 => Self::Object(reader.short()?),
            8 => Self::Uninitialized(reader.short()?),
            _ => return None,
        })
    }

    fn write(self, out: &mut Vec<u8>) {
        match self {
            Self::Top => out.push(0),
            Self::Simple(tag) | Self::Wide(tag) => out.push(tag),
            Self::Object(index) => {
                out.push(7);
                out.extend(index.to_be_bytes());
            }
            Self::Uninitialized(offset) => {
                out.push(8);
                out.extend(offset.to_be_bytes());
            }
        }
    }
}

#[derive(Debug, Clone)]
pub(super) struct Frame {
    pub(super) offset: usize,
    pub(super) locals: Vec<Type>,
    pub(super) stack: Vec<Type>,
}

/// The frame a method starts with, of which only the count of locals matters: the first stored
/// frame may keep or drop some.
pub(super) fn initial(descriptor: &str, class: &dyn Fn(&str) -> Option<u16>) -> Option<Frame> {
    let mut locals = vec![Type::Simple(6)];
    for parameter in parameters(descriptor)?.0 {
        locals.push(match parameter.bytes().next()? {
            b'J' => Type::Wide(4),
            b'D' => Type::Wide(3),
            b'F' => Type::Simple(2),
            b'L' => Type::Object(class(parameter.strip_prefix('L')?.strip_suffix(';')?)?),
            b'[' => Type::Object(class(parameter)?),
            _ => Type::Simple(1),
        });
    }
    Some(Frame {
        offset: 0,
        locals,
        stack: Vec::new(),
    })
}

fn types(reader: &mut Reader<'_>, count: usize) -> Option<Vec<Type>> {
    (0..count).map(|_| Type::read(reader)).collect()
}

/// The frame `kind` makes of `last`, and how far past it.
fn next(reader: &mut Reader<'_>, kind: u8, last: &Frame) -> Option<(usize, Frame)> {
    let mut frame = Frame {
        stack: Vec::new(),
        ..last.clone()
    };
    let delta = match kind {
        0..=SAME_LIMIT => usize::from(kind),
        64..=SAME_ONE_LIMIT => {
            frame.stack = types(reader, 1)?;
            usize::from(kind - SAME_LIMIT - 1)
        }
        _ => {
            let delta = usize::from(reader.short()?);
            match kind {
                SAME_ONE_EXTENDED => frame.stack = types(reader, 1)?,
                248..=CHOP_LIMIT => {
                    let kept = frame
                        .locals
                        .len()
                        .checked_sub((SAME_EXTENDED - kind).into())?;
                    frame.locals.truncate(kept);
                }
                SAME_EXTENDED => {}
                252..=APPEND_LIMIT => {
                    let added = types(reader, (kind - SAME_EXTENDED).into())?;
                    frame.locals.extend(added);
                }
                FULL => {
                    let count = reader.short()?.into();
                    frame.locals = types(reader, count)?;
                    let count = reader.short()?.into();
                    frame.stack = types(reader, count)?;
                }
                _ => return None,
            }
            delta
        }
    };
    Some((delta, frame))
}

/// The frames of a `StackMapTable` attribute.
pub(super) fn read(body: &[u8], start: &Frame) -> Option<Vec<Frame>> {
    let mut reader = Reader(body);
    let count = reader.short()?;
    let mut found: Vec<Frame> = Vec::new();
    for _ in 0..count {
        let kind = reader.byte()?;
        let last = found.last();
        let (delta, mut frame) = next(&mut reader, kind, last.unwrap_or(start))?;
        frame.offset = last.map_or(delta, |last| last.offset + delta + 1);
        found.push(frame);
    }
    Some(found)
}

/// A `StackMapTable` of full frames; `frames` are in the order of their offsets.
pub(super) fn write(frames: &[Frame]) -> Option<Vec<u8>> {
    let mut out = u16::try_from(frames.len()).ok()?.to_be_bytes().to_vec();
    let mut after = 0;
    for frame in frames {
        out.push(FULL);
        let delta = frame.offset.checked_sub(after)?;
        out.extend(u16::try_from(delta).ok()?.to_be_bytes());
        for list in [&frame.locals, &frame.stack] {
            out.extend(u16::try_from(list.len()).ok()?.to_be_bytes());
            for held in list {
                held.write(&mut out);
            }
        }
        after = frame.offset + 1;
    }
    Some(out)
}
