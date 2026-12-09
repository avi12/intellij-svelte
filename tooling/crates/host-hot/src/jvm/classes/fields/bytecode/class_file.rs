//! A class file that can be changed and written back: the pool only ever grows, so every index the
//! code holds stays right.

mod pool;

use crate::jvm::classes::parse::pool::Reader;

pub(in crate::jvm::classes::fields) use pool::{Pool, Reference};

const MAGIC: u32 = 0xCAFE_BABE;

#[derive(Debug, Clone)]
pub(in crate::jvm::classes::fields) struct Attribute {
    pub(in crate::jvm::classes::fields) name: u16,
    pub(in crate::jvm::classes::fields) body: Vec<u8>,
}

/// A field or a method.
#[derive(Debug, Clone)]
pub(in crate::jvm::classes::fields) struct Item {
    pub(in crate::jvm::classes::fields) access: u16,
    pub(in crate::jvm::classes::fields) name: u16,
    pub(in crate::jvm::classes::fields) descriptor: u16,
    pub(in crate::jvm::classes::fields) attributes: Vec<Attribute>,
}

#[derive(Debug, Clone)]
pub(in crate::jvm::classes::fields) struct ClassFile {
    pub(in crate::jvm::classes::fields) version: u32,
    pub(in crate::jvm::classes::fields) pool: Pool,
    pub(in crate::jvm::classes::fields) access: u16,
    pub(in crate::jvm::classes::fields) this: u16,
    pub(in crate::jvm::classes::fields) parent: u16,
    pub(in crate::jvm::classes::fields) interfaces: Vec<u16>,
    pub(in crate::jvm::classes::fields) fields: Vec<Item>,
    pub(in crate::jvm::classes::fields) methods: Vec<Item>,
    pub(in crate::jvm::classes::fields) attributes: Vec<Attribute>,
}

pub(in crate::jvm::classes::fields) fn read_attributes(
    reader: &mut Reader<'_>,
) -> Option<Vec<Attribute>> {
    (0..reader.short()?)
        .map(|_| {
            let name = reader.short()?;
            let length = usize::try_from(reader.int()?).ok()?;
            let body = reader.take(length)?.to_vec();
            Some(Attribute { name, body })
        })
        .collect()
}

pub(in crate::jvm::classes::fields) fn write_attributes(
    attributes: &[Attribute],
    out: &mut Vec<u8>,
) -> Option<()> {
    out.extend(u16::try_from(attributes.len()).ok()?.to_be_bytes());
    for attribute in attributes {
        out.extend(attribute.name.to_be_bytes());
        out.extend(u32::try_from(attribute.body.len()).ok()?.to_be_bytes());
        out.extend(&attribute.body);
    }
    Some(())
}

fn read_items(reader: &mut Reader<'_>) -> Option<Vec<Item>> {
    (0..reader.short()?)
        .map(|_| {
            Some(Item {
                access: reader.short()?,
                name: reader.short()?,
                descriptor: reader.short()?,
                attributes: read_attributes(reader)?,
            })
        })
        .collect()
}

fn write_items(items: &[Item], out: &mut Vec<u8>) -> Option<()> {
    out.extend(u16::try_from(items.len()).ok()?.to_be_bytes());
    for item in items {
        for value in [item.access, item.name, item.descriptor] {
            out.extend(value.to_be_bytes());
        }
        write_attributes(&item.attributes, out)?;
    }
    Some(())
}

impl ClassFile {
    /// An empty class that extends `parent`.
    pub(in crate::jvm::classes::fields) fn new(
        version: u32,
        name: &str,
        parent: &str,
    ) -> Option<Self> {
        let mut pool = Pool::new();
        Some(Self {
            version,
            this: pool.add_class(name)?,
            parent: pool.add_class(parent)?,
            pool,
            access: 0,
            interfaces: Vec::new(),
            fields: Vec::new(),
            methods: Vec::new(),
            attributes: Vec::new(),
        })
    }

    pub(in crate::jvm::classes::fields) fn read(bytes: &[u8]) -> Option<Self> {
        let mut reader = Reader(bytes);
        let is_class_file = reader.int()? == MAGIC;
        if !is_class_file {
            return None;
        }
        let version = reader.int()?;
        let pool = Pool::read(&mut reader)?;
        let (access, this, parent) = (reader.short()?, reader.short()?, reader.short()?);
        let interfaces = (0..reader.short()?)
            .map(|_| reader.short())
            .collect::<Option<_>>()?;
        Some(Self {
            version,
            pool,
            access,
            this,
            parent,
            interfaces,
            fields: read_items(&mut reader)?,
            methods: read_items(&mut reader)?,
            attributes: read_attributes(&mut reader)?,
        })
    }

    pub(in crate::jvm::classes::fields) fn write(&self) -> Option<Vec<u8>> {
        let mut out = MAGIC.to_be_bytes().to_vec();
        out.extend(self.version.to_be_bytes());
        self.pool.write(&mut out)?;
        let count = u16::try_from(self.interfaces.len()).ok()?;
        for value in [self.access, self.this, self.parent, count]
            .into_iter()
            .chain(self.interfaces.iter().copied())
        {
            out.extend(value.to_be_bytes());
        }
        write_items(&self.fields, &mut out)?;
        write_items(&self.methods, &mut out)?;
        write_attributes(&self.attributes, &mut out)?;
        Some(out)
    }

    pub(in crate::jvm::classes::fields) fn name(&self) -> Option<&str> {
        self.pool.class(self.this)
    }

    /// The attribute of that name among `attributes`.
    pub(in crate::jvm::classes::fields) fn attribute<'a>(
        &self,
        attributes: &'a [Attribute],
        name: &str,
    ) -> Option<&'a Attribute> {
        attributes
            .iter()
            .find(|found| self.pool.text(found.name) == Some(name))
    }

    /// The name and descriptor of a field or method.
    pub(in crate::jvm::classes::fields) fn signature(&self, item: &Item) -> Option<(&str, &str)> {
        Some((self.pool.text(item.name)?, self.pool.text(item.descriptor)?))
    }
}
