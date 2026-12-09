//! The bytes of a class file and its constant pool.

use std::collections::BTreeMap;

use crate::jvm::classes::parse::Member;

pub(in crate::jvm::classes) struct Reader<'a>(pub(in crate::jvm::classes) &'a [u8]);

impl<'a> Reader<'a> {
    pub(in crate::jvm::classes) fn take(&mut self, length: usize) -> Option<&'a [u8]> {
        let (taken, rest) = self.0.split_at_checked(length)?;
        self.0 = rest;
        Some(taken)
    }

    fn array<const N: usize>(&mut self) -> Option<[u8; N]> {
        self.take(N)?.try_into().ok()
    }

    pub(in crate::jvm::classes) fn byte(&mut self) -> Option<u8> {
        self.array::<1>().map(u8::from_be_bytes)
    }

    pub(in crate::jvm::classes) fn short(&mut self) -> Option<u16> {
        self.array().map(u16::from_be_bytes)
    }

    pub(in crate::jvm::classes) fn int(&mut self) -> Option<u32> {
        self.array().map(u32::from_be_bytes)
    }
}

pub(in crate::jvm::classes) enum Constant {
    Text(String),
    Class(u16),
    /// A field, method or interface method.
    Reference(u16, u16),
    NameAndType(u16, u16),
    InvokeDynamic(u16),
    MethodType(u16),
    Other,
}

pub(super) struct Pool(BTreeMap<u16, Constant>);

/// The constant pool tags of the class file format (JVMS 4.4).
pub(in crate::jvm::classes) const TEXT: u8 = 1;
const INTEGER: u8 = 3;
const FLOAT: u8 = 4;
pub(in crate::jvm::classes) const LONG: u8 = 5;
pub(in crate::jvm::classes) const DOUBLE: u8 = 6;
pub(in crate::jvm::classes) const CLASS: u8 = 7;
pub(in crate::jvm::classes) const STRING: u8 = 8;
pub(in crate::jvm::classes) const FIELD: u8 = 9;
pub(in crate::jvm::classes) const METHOD: u8 = 10;
pub(in crate::jvm::classes) const INTERFACE_METHOD: u8 = 11;
pub(in crate::jvm::classes) const NAME_AND_TYPE: u8 = 12;
pub(in crate::jvm::classes) const METHOD_HANDLE: u8 = 15;
const METHOD_TYPE: u8 = 16;
const DYNAMIC: u8 = 17;
pub(in crate::jvm::classes) const INVOKE_DYNAMIC: u8 = 18;
const MODULE: u8 = 19;
const PACKAGE: u8 = 20;

/// The length of an index into the pool.
const INDEX_LENGTH: usize = size_of::<u16>();
const WORD_LENGTH: usize = size_of::<u32>();
const LONG_LENGTH: usize = size_of::<u64>();
/// A method handle is a kind and an index.
const HANDLE_LENGTH: usize = size_of::<u8>() + INDEX_LENGTH;

/// Reads a constant that names no class, of which only the length matters.
fn skip(reader: &mut Reader<'_>, length: usize) -> Option<Constant> {
    reader.take(length)?;
    Some(Constant::Other)
}

pub(in crate::jvm::classes) fn constant(tag: u8, reader: &mut Reader<'_>) -> Option<Constant> {
    Some(match tag {
        TEXT => {
            let length = usize::from(reader.short()?);
            Constant::Text(String::from_utf8_lossy(reader.take(length)?).into_owned())
        }
        CLASS => Constant::Class(reader.short()?),
        FIELD | METHOD | INTERFACE_METHOD => Constant::Reference(reader.short()?, reader.short()?),
        NAME_AND_TYPE => Constant::NameAndType(reader.short()?, reader.short()?),
        METHOD_TYPE => Constant::MethodType(reader.short()?),
        INVOKE_DYNAMIC => {
            reader.short()?;
            Constant::InvokeDynamic(reader.short()?)
        }
        LONG | DOUBLE => skip(reader, LONG_LENGTH)?,
        INTEGER | FLOAT | DYNAMIC => skip(reader, WORD_LENGTH)?,
        METHOD_HANDLE => skip(reader, HANDLE_LENGTH)?,
        STRING | MODULE | PACKAGE => skip(reader, INDEX_LENGTH)?,
        _ => return None,
    })
}

impl Pool {
    pub(super) fn read(reader: &mut Reader<'_>) -> Option<Self> {
        let count = reader.short()?;
        let mut constants = BTreeMap::new();
        let mut index = 1;
        loop {
            let is_listed = index < count;
            if !is_listed {
                break;
            }
            let tag = reader.byte()?;
            constants.insert(index, constant(tag, reader)?);
            // A long or a double takes two places
            let is_wide = matches!(tag, LONG | DOUBLE);
            index += if is_wide { 2 } else { 1 };
        }
        Some(Self(constants))
    }

    pub(super) fn constants(&self) -> impl Iterator<Item = &Constant> {
        self.0.values()
    }

    pub(super) fn text(&self, index: u16) -> Option<&str> {
        match self.0.get(&index)? {
            Constant::Text(text) => Some(text),
            _ => None,
        }
    }

    pub(super) fn class(&self, index: u16) -> Option<&str> {
        match self.0.get(&index)? {
            Constant::Class(name) => self.text(*name),
            _ => None,
        }
    }

    pub(super) fn member(&self, index: u16) -> Option<Member> {
        match self.0.get(&index)? {
            Constant::NameAndType(name, descriptor) => Some(Member {
                name: self.text(*name)?.to_owned(),
                descriptor: self.text(*descriptor)?.to_owned(),
            }),
            _ => None,
        }
    }
}

/// The class file whose pool starts where `reader` stands, with its texts changed.
pub(super) fn rewrite(
    bytes: &[u8],
    mut reader: Reader<'_>,
    change: &dyn Fn(&str) -> Option<String>,
) -> Option<Vec<u8>> {
    let offset = |reader: &Reader<'_>| bytes.len() - reader.0.len();
    let count = reader.short()?;
    let mut written = bytes.get(..offset(&reader))?.to_vec();
    let mut index = 1;
    loop {
        let is_listed = index < count;
        if !is_listed {
            break;
        }
        let start = offset(&reader);
        let tag = reader.byte()?;
        let found = constant(tag, &mut reader)?;
        let replaced = match &found {
            Constant::Text(text) => change(text),
            _ => None,
        };
        if let Some(text) = replaced {
            written.push(tag);
            written.extend(u16::try_from(text.len()).ok()?.to_be_bytes());
            written.extend(text.as_bytes());
        } else {
            written.extend(bytes.get(start..offset(&reader))?);
        }
        let is_wide = matches!(tag, LONG | DOUBLE);
        index += if is_wide { 2 } else { 1 };
    }
    written.extend(reader.0);
    Some(written)
}

/// The classes a descriptor such as `(La/B;I)Lc/D;` names.
pub(super) fn described(descriptor: &str) -> impl Iterator<Item = &str> {
    descriptor
        .split(';')
        .filter_map(|part| Some(part.split_once('L')?.1))
}
