//! Which classes a class file names: every class reference, field and method type of a class file
//! is spelled in one of its constant pool's text entries, so a class that uses another names it
//! there, alone (`a/B`) or inside a type (`La/B;`).

/// The tags of a class file's constant pool (JVM specification 4.4).
const UTF8: u8 = 1;
const INTEGER: u8 = 3;
const FLOAT: u8 = 4;
const LONG: u8 = 5;
const DOUBLE: u8 = 6;
const CLASS: u8 = 7;
const STRING: u8 = 8;
const FIELD_REF: u8 = 9;
const METHOD_REF: u8 = 10;
const INTERFACE_METHOD_REF: u8 = 11;
const NAME_AND_TYPE: u8 = 12;
const METHOD_HANDLE: u8 = 15;
const METHOD_TYPE: u8 = 16;
const DYNAMIC: u8 = 17;
const INVOKE_DYNAMIC: u8 = 18;
const MODULE: u8 = 19;
const PACKAGE: u8 = 20;

/// Magic, minor and major version.
const HEADER: usize = 8;
/// A pool index, a text's length.
const SHORT: usize = 2;
const BITS_PER_BYTE: usize = 8;
/// A method handle: its kind, then a pool index.
const HANDLE: usize = 3;
/// Two pool indexes, or a 32-bit value.
const WORD: usize = 4;
/// A 64-bit value.
const WIDE: usize = 8;

/// The size of an entry after its tag, a text's aside; none for a tag no class file has.
const fn size_of(tag: u8) -> Option<usize> {
    match tag {
        CLASS | STRING | METHOD_TYPE | MODULE | PACKAGE => Some(SHORT),
        METHOD_HANDLE => Some(HANDLE),
        INTEGER | FLOAT | FIELD_REF | METHOD_REF | INTERFACE_METHOD_REF | NAME_AND_TYPE
        | DYNAMIC | INVOKE_DYNAMIC => Some(WORD),
        LONG | DOUBLE => Some(WIDE),
        _ => None,
    }
}

/// A long or a double takes two slots of the pool.
const fn slots_of(tag: u8) -> usize {
    match tag {
        LONG | DOUBLE => 2,
        _ => 1,
    }
}

fn two_bytes(bytes: &[u8], offset: usize) -> Option<usize> {
    let pair = bytes.get(offset..offset.checked_add(SHORT)?)?;
    let (high, low) = (pair.first()?, pair.get(1)?);
    Some(usize::from(*high) << BITS_PER_BYTE | usize::from(*low))
}

/// The text entries of a class file's constant pool; none for bytes that are not a class file.
fn texts(bytes: &[u8]) -> Vec<&[u8]> {
    let mut found = Vec::new();
    let Some(count) = two_bytes(bytes, HEADER) else {
        return found;
    };
    let mut offset = HEADER + SHORT;
    let mut index = 1;
    loop {
        let is_read = index >= count;
        if is_read {
            return found;
        }
        let Some(&tag) = bytes.get(offset) else {
            return found;
        };
        offset += 1;
        let is_text = tag == UTF8;
        let size = if is_text {
            let Some(text) = two_bytes(bytes, offset)
                .and_then(|length| bytes.get(offset + SHORT..offset + SHORT + length))
            else {
                return found;
            };
            found.push(text);
            SHORT + text.len()
        } else {
            let Some(size) = size_of(tag) else {
                return found;
            };
            size
        };
        offset += size;
        index += slots_of(tag);
    }
}

fn contains(text: &[u8], part: &[u8]) -> bool {
    !part.is_empty() && text.windows(part.len()).any(|window| window == part)
}

/// Whether the class file `bytes` names the class `name` (internal form, `a/B`).
pub(crate) fn uses(bytes: &[u8], name: &str) -> bool {
    let as_type = format!("L{name};");
    texts(bytes)
        .into_iter()
        .any(|text| text == name.as_bytes() || contains(text, as_type.as_bytes()))
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    /// A class file whose pool holds `texts`, an int and a long, as a compiler writes one.
    pub(crate) fn class_file(texts: &[&str]) -> Vec<u8> {
        const MAGIC: [u8; 4] = [0xCA, 0xFE, 0xBA, 0xBE];
        const JAVA_21: [u8; 4] = [0, 0, 0, 65];
        // The int and the long take three slots, and the pool counts from one
        const OTHER_SLOTS: usize = 4;
        let mut bytes = [MAGIC, JAVA_21].concat();
        let count = u16::try_from(texts.len() + OTHER_SLOTS).unwrap();
        bytes.extend(count.to_be_bytes());
        bytes.push(INTEGER);
        bytes.extend(1_u32.to_be_bytes());
        bytes.push(LONG);
        bytes.extend(2_u64.to_be_bytes());
        for text in texts {
            bytes.push(UTF8);
            bytes.extend(u16::try_from(text.len()).unwrap().to_be_bytes());
            bytes.extend(text.as_bytes());
        }
        bytes
    }

    #[test]
    fn a_class_named_alone_or_in_a_type_is_used() {
        let bytes = class_file(&["a/User", "(La/Held;)V", "a/Plain"]);
        assert!(uses(&bytes, "a/Held"));
        assert!(uses(&bytes, "a/Plain"));
        assert!(!uses(&bytes, "a/Hel"));
        assert!(!uses(&bytes, "a/Other"));
    }

    #[test]
    fn bytes_that_are_no_class_file_name_nothing() {
        assert!(!uses(b"one", "one"));
        assert!(!uses(&[], "a/B"));
    }
}
