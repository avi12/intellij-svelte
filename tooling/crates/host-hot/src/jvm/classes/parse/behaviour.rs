//! What a class does, apart from where its source lines are: a comment added above a method moves
//! its line numbers and nothing else, so the JVM has nothing to take.

use std::hash::{DefaultHasher, Hasher};

use crate::jvm::classes::parse::pool::{Pool, Reader};
use crate::jvm::classes::parse::{attribute, MAGIC};

/// Attributes that only say where in the source the code was: a stack trace's line, a debugger's
/// mapping of inlined code.
const POSITIONS: [&str; 2] = ["LineNumberTable", "SourceDebugExtension"];
const CODE: &str = "Code";
/// The bytes of a handler in the exception table: start, end, handler and catch type.
const HANDLER_LENGTH: usize = 8;
/// Access, this and super of a class; access, name and descriptor of a member.
const CLASS_HEADER: usize = 6;
const MEMBER_HEADER: usize = 6;
/// The stack size and the number of locals of a method.
const FRAME: usize = 4;

/// A digest of the class file without its line numbers, or nothing when it is no class file.
pub(in crate::jvm::classes) fn behaviour(bytes: &[u8]) -> Option<u64> {
    let mut reader = Reader(bytes);
    let is_class_file = reader.int()? == MAGIC;
    if !is_class_file {
        return None;
    }
    let mut hasher = DefaultHasher::new();
    // The version, then the constant pool, which only the names of the attributes read here
    reader.int()?;
    let before = reader.0;
    let pool = Pool::read(&mut reader)?;
    hasher.write(before.get(..before.len() - reader.0.len())?);
    // Access, this, super, the interfaces
    hasher.write(reader.take(CLASS_HEADER)?);
    let interfaces = reader.short()?;
    hasher.write(&interfaces.to_be_bytes());
    hasher.write(reader.take(usize::from(interfaces) * 2)?);
    for is_methods in [false, true] {
        members(&mut reader, &pool, &mut hasher, is_methods)?;
    }
    attributes(&mut reader, &pool, &mut hasher, false)?;
    Some(hasher.finish())
}

fn members(
    reader: &mut Reader<'_>,
    pool: &Pool,
    hasher: &mut DefaultHasher,
    is_methods: bool,
) -> Option<()> {
    let count = reader.short()?;
    hasher.write(&count.to_be_bytes());
    for _ in 0..count {
        // Access, name, descriptor
        hasher.write(reader.take(MEMBER_HEADER)?);
        attributes(reader, pool, hasher, is_methods)?;
    }
    Some(())
}

/// Hashes a list of attributes, the positions left out; a method's code is read into.
fn attributes(
    reader: &mut Reader<'_>,
    pool: &Pool,
    hasher: &mut DefaultHasher,
    is_in_method: bool,
) -> Option<()> {
    let count = reader.short()?;
    let mut kept = 0_u16;
    let mut body = DefaultHasher::new();
    for _ in 0..count {
        let (name, content) = attribute(reader, pool)?;
        if POSITIONS.contains(&name) {
            continue;
        }
        kept += 1;
        body.write(name.as_bytes());
        let is_code = is_in_method && name == CODE;
        if is_code {
            code(content, pool, &mut body)?;
            continue;
        }
        body.write(content);
    }
    hasher.write(&kept.to_be_bytes());
    hasher.write_u64(body.finish());
    Some(())
}

fn code(content: &[u8], pool: &Pool, hasher: &mut DefaultHasher) -> Option<()> {
    let mut reader = Reader(content);
    // Stack and locals
    hasher.write(reader.take(FRAME)?);
    let length = usize::try_from(reader.int()?).ok()?;
    hasher.write(reader.take(length)?);
    let handlers = reader.short()?;
    hasher.write(reader.take(usize::from(handlers) * HANDLER_LENGTH)?);
    attributes(&mut reader, pool, hasher, false)
}

#[cfg(test)]
mod tests {
    use crate::jvm::classes::fixture::{
        lined_class as class, IDLES_THEN_RETURNS, LINES_AT_TOP, LINES_MOVED_DOWN, RETURNS,
    };
    use crate::jvm::classes::parse::behaviour::behaviour;

    #[test]
    fn moved_lines_are_no_other_behaviour_but_other_code_is() {
        let before = class(RETURNS, LINES_AT_TOP);
        let moved = class(RETURNS, LINES_MOVED_DOWN);
        let other = class(IDLES_THEN_RETURNS, LINES_AT_TOP);
        assert_ne!(before, moved);
        assert_eq!(behaviour(&before), behaviour(&moved));
        assert!(behaviour(&before).is_some());
        assert_ne!(behaviour(&before), behaviour(&other));
    }

    #[test]
    fn what_is_no_class_file_has_no_behaviour() {
        assert_eq!(behaviour(&[1, 2, 3]), None);
    }
}
