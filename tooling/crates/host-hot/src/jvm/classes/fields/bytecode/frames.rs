//! The stack map of a method, as whole frames rather than as each differs from the one before.

use crate::jvm::classes::fields::bytecode::instructions::parameters;
use crate::jvm::classes::parse::pool::Reader;

/// The tags of the verification types.
const TOP: u8 = 0;
const INTEGER: u8 = 1;
const FLOAT: u8 = 2;
const DOUBLE: u8 = 3;
const LONG: u8 = 4;
const NULL: u8 = 5;
const UNINITIALIZED_THIS: u8 = 6;
const OBJECT: u8 = 7;
const UNINITIALIZED: u8 = 8;
/// The kinds of stored frame, by the first or last of each range.
const SAME_LIMIT: u8 = 63;
const SAME_ONE_FIRST: u8 = 64;
const CHOP_FIRST: u8 = 248;
const APPEND_FIRST: u8 = 252;
const SAME_ONE_LIMIT: u8 = 127;
const SAME_ONE_EXTENDED: u8 = 247;
const CHOP_LIMIT: u8 = 250;
const SAME_EXTENDED: u8 = 251;
const APPEND_LIMIT: u8 = 254;
const FULL: u8 = 255;

/// What a local or a stack place holds (JVMS 4.7.4).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(in crate::jvm::classes::fields) enum Type {
    Top,
    /// A type of one word that names nothing.
    Simple(u8),
    Wide(u8),
    Object(u16),
    /// The offset of the `new` that made it.
    Uninitialized(u16),
}

impl Type {
    pub(in crate::jvm::classes::fields) const fn slots(self) -> usize {
        match self {
            Self::Wide(_) => 2,
            _ => 1,
        }
    }

    fn read(reader: &mut Reader<'_>) -> Option<Self> {
        Some(match reader.byte()? {
            TOP => Self::Top,
            tag @ (INTEGER | FLOAT | NULL | UNINITIALIZED_THIS) => Self::Simple(tag),
            tag @ (DOUBLE | LONG) => Self::Wide(tag),
            OBJECT => Self::Object(reader.short()?),
            UNINITIALIZED => Self::Uninitialized(reader.short()?),
            _ => return None,
        })
    }

    fn write(self, out: &mut Vec<u8>) {
        match self {
            Self::Top => out.push(TOP),
            Self::Simple(tag) | Self::Wide(tag) => out.push(tag),
            Self::Object(index) => {
                out.push(OBJECT);
                out.extend(index.to_be_bytes());
            }
            Self::Uninitialized(offset) => {
                out.push(UNINITIALIZED);
                out.extend(offset.to_be_bytes());
            }
        }
    }
}

#[derive(Debug, Clone)]
pub(in crate::jvm::classes::fields) struct Frame {
    pub(in crate::jvm::classes::fields) offset: usize,
    pub(in crate::jvm::classes::fields) locals: Vec<Type>,
    pub(in crate::jvm::classes::fields) stack: Vec<Type>,
}

/// The frame a method starts with, of which only the count of locals matters: the first stored
/// frame may keep or drop some.
pub(in crate::jvm::classes::fields) fn initial(
    descriptor: &str,
    class: &dyn Fn(&str) -> Option<u16>,
) -> Option<Frame> {
    let mut locals = vec![Type::Simple(UNINITIALIZED_THIS)];
    for parameter in parameters(descriptor)?.0 {
        locals.push(match parameter.bytes().next()? {
            b'J' => Type::Wide(LONG),
            b'D' => Type::Wide(DOUBLE),
            b'F' => Type::Simple(FLOAT),
            b'L' => Type::Object(class(parameter.strip_prefix('L')?.strip_suffix(';')?)?),
            b'[' => Type::Object(class(parameter)?),
            _ => Type::Simple(INTEGER),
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
        SAME_ONE_FIRST..=SAME_ONE_LIMIT => {
            frame.stack = types(reader, 1)?;
            usize::from(kind - SAME_LIMIT - 1)
        }
        _ => {
            let delta = usize::from(reader.short()?);
            match kind {
                SAME_ONE_EXTENDED => frame.stack = types(reader, 1)?,
                CHOP_FIRST..=CHOP_LIMIT => {
                    let kept = frame
                        .locals
                        .len()
                        .checked_sub((SAME_EXTENDED - kind).into())?;
                    frame.locals.truncate(kept);
                }
                SAME_EXTENDED => {}
                APPEND_FIRST..=APPEND_LIMIT => {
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
pub(in crate::jvm::classes::fields) fn read(body: &[u8], start: &Frame) -> Option<Vec<Frame>> {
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
pub(in crate::jvm::classes::fields) fn write(frames: &[Frame]) -> Option<Vec<u8>> {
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

/// What stands where a frame names an object that is not made yet.
struct Place<'a> {
    /// Writes it for the object of the `new` at an offset.
    made: &'a dyn Fn(u16, &mut Vec<u8>),
    /// The tag for the object of the constructor itself.
    receiver: u8,
}

/// Copies `count` verification types, and has `place` write each that is an object a `new` made.
fn copy_types(
    reader: &mut Reader<'_>,
    count: usize,
    place: &Place<'_>,
    out: &mut Vec<u8>,
) -> Option<()> {
    for _ in 0..count {
        let tag = reader.byte()?;
        match tag {
            OBJECT => {
                out.push(tag);
                out.extend(reader.short()?.to_be_bytes());
            }
            UNINITIALIZED => (place.made)(reader.short()?, out),
            UNINITIALIZED_THIS => out.push(place.receiver),
            _ => out.push(tag),
        }
    }
    Some(())
}

/// The kind of a stored frame and its distance from the one before, in the longer form when the
/// kind has no room for it.
fn write_head(kind: u8, delta: u16, out: &mut Vec<u8>) {
    let short = u8::try_from(delta)
        .ok()
        .filter(|&found| found <= SAME_LIMIT);
    match (kind, short) {
        (0..=SAME_LIMIT, Some(short)) => out.push(short),
        (SAME_ONE_FIRST..=SAME_ONE_LIMIT, Some(short)) => out.push(SAME_ONE_FIRST + short),
        _ => {
            out.push(match kind {
                0..=SAME_LIMIT => SAME_EXTENDED,
                SAME_ONE_FIRST..=SAME_ONE_LIMIT => SAME_ONE_EXTENDED,
                _ => kind,
            });
            out.extend(delta.to_be_bytes());
        }
    }
}

/// A `StackMapTable` copied frame by frame. With `moved` as an offset and a length, the frames at
/// that offset or after it are that much further on.
fn copied(body: &[u8], moved: Option<(u16, u16)>, place: &Place<'_>) -> Option<Vec<u8>> {
    let mut reader = Reader(body);
    let count = reader.short()?;
    let mut out = count.to_be_bytes().to_vec();
    let mut offset: Option<u16> = None;
    let mut pending = moved;
    for _ in 0..count {
        let kind = reader.byte()?;
        let is_reserved = kind > SAME_ONE_LIMIT && kind < SAME_ONE_EXTENDED;
        if is_reserved {
            return None;
        }
        let mut delta = match kind {
            0..=SAME_LIMIT => u16::from(kind),
            SAME_ONE_FIRST..=SAME_ONE_LIMIT => u16::from(kind - SAME_ONE_FIRST),
            _ => reader.short()?,
        };
        let here = match offset {
            Some(last) => last.checked_add(delta)?.checked_add(1)?,
            None => delta,
        };
        offset = Some(here);
        // Only the first frame that moves gets further from the one before it
        if let Some((_, length_added)) = pending.filter(|&(from, _)| here >= from) {
            delta = delta.checked_add(length_added)?;
            pending = None;
        }
        write_head(kind, delta, &mut out);
        match kind {
            SAME_ONE_FIRST..=SAME_ONE_LIMIT | SAME_ONE_EXTENDED => {
                copy_types(&mut reader, 1, place, &mut out)?;
            }
            APPEND_FIRST..=APPEND_LIMIT => {
                let added = usize::from(kind - SAME_EXTENDED);
                copy_types(&mut reader, added, place, &mut out)?;
            }
            FULL => {
                for _ in 0..2 {
                    let length = reader.short()?;
                    out.extend(length.to_be_bytes());
                    copy_types(&mut reader, length.into(), place, &mut out)?;
                }
            }
            _ => {}
        }
    }
    Some(out)
}

/// A `StackMapTable` of code that gained `length_added` bytes at `split`.
pub(in crate::jvm::classes::fields) fn moved(
    body: &[u8],
    split: u16,
    length_added: u16,
) -> Option<Vec<u8>> {
    let made = |offset: u16, out: &mut Vec<u8>| {
        let is_after = offset >= split;
        let shift = if is_after { length_added } else { 0 };
        Type::Uninitialized(offset.saturating_add(shift)).write(out);
    };
    let place = Place {
        made: &made,
        receiver: UNINITIALIZED_THIS,
    };
    copied(body, Some((split, length_added)), &place)
}

/// A `StackMapTable` as it is, but for the objects made by the `new` instructions at `news`:
/// those become `null`, which an instruction that replaced the `new` leaves there. Each frame
/// keeps its kind, so no offset moves.
pub(in crate::jvm::classes::fields) fn nulled(body: &[u8], news: &[u16]) -> Option<Vec<u8>> {
    let made = |offset: u16, out: &mut Vec<u8>| {
        if news.contains(&offset) {
            out.push(NULL);
        } else {
            Type::Uninitialized(offset).write(out);
        }
    };
    let place = Place {
        made: &made,
        receiver: UNINITIALIZED_THIS,
    };
    copied(body, None, &place)
}

/// A `StackMapTable` of the part of a constructor that runs as a static method before there is an
/// object: nothing reads its first local, so the frames say nothing of it.
pub(in crate::jvm::classes::fields) fn unstarted(body: &[u8]) -> Option<Vec<u8>> {
    let made = |offset: u16, out: &mut Vec<u8>| Type::Uninitialized(offset).write(out);
    let place = Place {
        made: &made,
        receiver: TOP,
    };
    copied(body, None, &place)
}
