//! A class file that can be changed and written back: the pool only ever grows, so every index the
//! code holds stays right.

use crate::jvm::classes::parse::pool::{self, Reader};

const MAGIC: u32 = 0xCAFE_BABE;

/// A constant as its tag and the bytes after it; the second place of a long or double is empty.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct Entry {
    tag: u8,
    body: Vec<u8>,
}

#[derive(Debug, Clone, Default)]
pub(super) struct Pool(Vec<Option<Entry>>);

/// The owner, name and descriptor of a static method.
type StaticMethod = (String, String, String);

/// The static method a handle of a kind and a member is to point at instead, if any.
pub(super) type HandleTarget<'a> = dyn Fn(u8, Reference<'_>) -> Option<StaticMethod> + 'a;

/// The class and the name and type a field or method constant names.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) struct Reference<'a> {
    pub(super) owner: &'a str,
    pub(super) name: &'a str,
    pub(super) descriptor: &'a str,
}

/// The tag of an `invokedynamic` constant (JVMS 4.4).
const INVOKE_DYNAMIC: u8 = 18;

/// The name without the digits that follow a `$`.
fn counterless(name: &str) -> String {
    let mut out = String::with_capacity(name.len());
    let mut is_after_dollar = false;
    for character in name.chars() {
        let is_counter = is_after_dollar && character.is_ascii_digit();
        if is_counter {
            if !out.ends_with('#') {
                out.push('#');
            }
            continue;
        }
        is_after_dollar = character == '$' || (is_after_dollar && character == '#');
        out.push(character);
    }
    out
}

fn pair(body: &[u8]) -> Option<(u16, u16)> {
    let mut reader = Reader(body);
    Some((reader.short()?, reader.short()?))
}

impl Pool {
    fn new() -> Self {
        Self(vec![None])
    }

    fn entry(&self, index: u16) -> Option<&Entry> {
        self.0.get(usize::from(index))?.as_ref()
    }

    pub(super) fn text(&self, index: u16) -> Option<&str> {
        let entry = self.entry(index).filter(|entry| entry.tag == pool::TEXT)?;
        std::str::from_utf8(entry.body.get(2..)?).ok()
    }

    pub(super) fn class(&self, index: u16) -> Option<&str> {
        let entry = self.entry(index).filter(|entry| entry.tag == pool::CLASS)?;
        self.text(Reader(&entry.body).short()?)
    }

    /// A field, method or interface method constant.
    pub(super) fn reference(&self, index: u16) -> Option<Reference<'_>> {
        let entry = self.entry(index)?;
        let is_reference = matches!(
            entry.tag,
            pool::FIELD | pool::METHOD | pool::INTERFACE_METHOD
        );
        if !is_reference {
            return None;
        }
        let (owner, member) = pair(&entry.body)?;
        let (name, descriptor) = pair(&self.entry(member)?.body)?;
        Some(Reference {
            owner: self.class(owner)?,
            name: self.text(name)?,
            descriptor: self.text(descriptor)?,
        })
    }

    /// The descriptor an `invokedynamic` constant calls with.
    pub(super) fn dynamic_descriptor(&self, index: u16) -> Option<&str> {
        let (_, member) = pair(&self.entry(index)?.body)?;
        let (_, descriptor) = pair(&self.entry(member)?.body)?;
        self.text(descriptor)
    }

    /// What a constant says, whatever it points at, so that two builds of one statement agree: the
    /// digits that follow a `$` in a name (lambdas, anonymous classes) are the compiler's counters,
    /// and an `invokedynamic` is named by its call and not by its bootstrap.
    pub(super) fn describe(&self, index: u16) -> Option<String> {
        let entry = self.entry(index)?;
        let named = |text: u16| Some(counterless(self.text(text)?));
        Some(match entry.tag {
            pool::TEXT => self.text(index)?.to_owned(),
            pool::CLASS => format!("c:{}", named(Reader(&entry.body).short()?)?),
            pool::STRING => format!("s:{}", self.text(Reader(&entry.body).short()?)?),
            pool::NAME_AND_TYPE => {
                let (name, descriptor) = pair(&entry.body)?;
                format!("{}:{}", named(name)?, self.text(descriptor)?)
            }
            pool::FIELD | pool::METHOD | pool::INTERFACE_METHOD => {
                let found = self.reference(index)?;
                let (owner, name) = (counterless(found.owner), counterless(found.name));
                format!("r:{owner}.{name}:{}", found.descriptor)
            }
            INVOKE_DYNAMIC => {
                let (_, member) = pair(&entry.body)?;
                format!("d:{}", self.describe(member)?)
            }
            tag => format!("{tag}:{:?}", entry.body),
        })
    }

    /// Whether any text of the pool starts so.
    pub(super) fn has_text_starting(&self, prefix: &str) -> bool {
        (0..self.0.len())
            .filter_map(|index| self.text(u16::try_from(index).ok()?))
            .any(|text| text.starts_with(prefix))
    }

    /// The index of the constant, added unless the pool has it.
    fn add(&mut self, tag: u8, body: Vec<u8>) -> Option<u16> {
        let wanted = Entry { tag, body };
        let found = self
            .0
            .iter()
            .position(|entry| entry.as_ref() == Some(&wanted));
        if let Some(index) = found {
            return u16::try_from(index).ok();
        }
        let index = u16::try_from(self.0.len()).ok()?;
        // The count of the pool is written as one more than its places
        index.checked_add(1)?;
        self.0.push(Some(wanted));
        Some(index)
    }

    pub(super) fn add_text(&mut self, text: &str) -> Option<u16> {
        let mut body = u16::try_from(text.len()).ok()?.to_be_bytes().to_vec();
        body.extend(text.as_bytes());
        self.add(pool::TEXT, body)
    }

    pub(super) fn add_class(&mut self, name: &str) -> Option<u16> {
        let text = self.add_text(name)?;
        self.add(pool::CLASS, text.to_be_bytes().to_vec())
    }

    pub(super) fn add_string(&mut self, value: &str) -> Option<u16> {
        let text = self.add_text(value)?;
        self.add(pool::STRING, text.to_be_bytes().to_vec())
    }

    fn add_pair(&mut self, tag: u8, first: u16, second: u16) -> Option<u16> {
        let mut body = first.to_be_bytes().to_vec();
        body.extend(second.to_be_bytes());
        self.add(tag, body)
    }

    fn add_member(&mut self, tag: u8, wanted: Reference<'_>) -> Option<u16> {
        let owner = self.add_class(wanted.owner)?;
        let name = self.add_text(wanted.name)?;
        let descriptor = self.add_text(wanted.descriptor)?;
        let member = self.add_pair(pool::NAME_AND_TYPE, name, descriptor)?;
        self.add_pair(tag, owner, member)
    }

    pub(super) fn add_field(&mut self, wanted: Reference<'_>) -> Option<u16> {
        self.add_member(pool::FIELD, wanted)
    }

    pub(super) fn add_method(&mut self, wanted: Reference<'_>) -> Option<u16> {
        self.add_member(pool::METHOD, wanted)
    }

    pub(super) fn add_interface_method(&mut self, wanted: Reference<'_>) -> Option<u16> {
        self.add_member(pool::INTERFACE_METHOD, wanted)
    }

    /// The `invokestatic` kind of a method handle (JVMS 5.4.3.5).
    pub(super) fn add_static_handle(&mut self, wanted: Reference<'_>) -> Option<u16> {
        const REF_INVOKE_STATIC: u8 = 6;
        let method = self.add_method(wanted)?;
        let mut body = vec![REF_INVOKE_STATIC];
        body.extend(method.to_be_bytes());
        self.add(pool::METHOD_HANDLE, body)
    }

    pub(super) fn add_invoke_dynamic(
        &mut self,
        bootstrap: u16,
        name: &str,
        descriptor: &str,
    ) -> Option<u16> {
        let name = self.add_text(name)?;
        let descriptor = self.add_text(descriptor)?;
        let member = self.add_pair(pool::NAME_AND_TYPE, name, descriptor)?;
        self.add_pair(pool::INVOKE_DYNAMIC, bootstrap, member)
    }

    /// Points every method handle `target` answers for at the static method it names instead.
    pub(super) fn redirect_handles(&mut self, target: &HandleTarget<'_>) -> Option<bool> {
        let found: Vec<(usize, StaticMethod)> = self
            .0
            .iter()
            .enumerate()
            .filter_map(|(place, entry)| {
                let entry = entry
                    .as_ref()
                    .filter(|entry| entry.tag == pool::METHOD_HANDLE)?;
                let (&kind, rest) = entry.body.split_first()?;
                let used = self.reference(Reader(rest).short()?)?;
                Some((place, target(kind, used)?))
            })
            .collect();
        let is_changed = !found.is_empty();
        for (place, (owner, name, descriptor)) in found {
            let handle = self.add_static_handle(Reference {
                owner: &owner,
                name: &name,
                descriptor: &descriptor,
            })?;
            let body = self.entry(handle)?.body.clone();
            self.0.get_mut(place)?.as_mut()?.body = body;
        }
        Some(is_changed)
    }

    fn read(reader: &mut Reader<'_>) -> Option<Self> {
        let count = usize::from(reader.short()?);
        let mut entries = Self::new();
        loop {
            let is_listed = entries.0.len() < count;
            if !is_listed {
                break;
            }
            let tag = reader.byte()?;
            let before = reader.0;
            pool::constant(tag, reader)?;
            let body = before.get(..before.len() - reader.0.len())?.to_vec();
            entries.0.push(Some(Entry { tag, body }));
            if matches!(tag, pool::LONG | pool::DOUBLE) {
                entries.0.push(None);
            }
        }
        Some(entries)
    }

    fn write(&self, out: &mut Vec<u8>) -> Option<()> {
        out.extend(u16::try_from(self.0.len()).ok()?.to_be_bytes());
        for entry in self.0.iter().flatten() {
            out.push(entry.tag);
            out.extend(&entry.body);
        }
        Some(())
    }
}

#[derive(Debug, Clone)]
pub(super) struct Attribute {
    pub(super) name: u16,
    pub(super) body: Vec<u8>,
}

/// A field or a method.
#[derive(Debug, Clone)]
pub(super) struct Item {
    pub(super) access: u16,
    pub(super) name: u16,
    pub(super) descriptor: u16,
    pub(super) attributes: Vec<Attribute>,
}

#[derive(Debug, Clone)]
pub(super) struct ClassFile {
    pub(super) version: u32,
    pub(super) pool: Pool,
    pub(super) access: u16,
    pub(super) this: u16,
    pub(super) parent: u16,
    pub(super) interfaces: Vec<u16>,
    pub(super) fields: Vec<Item>,
    pub(super) methods: Vec<Item>,
    pub(super) attributes: Vec<Attribute>,
}

pub(super) fn read_attributes(reader: &mut Reader<'_>) -> Option<Vec<Attribute>> {
    (0..reader.short()?)
        .map(|_| {
            let name = reader.short()?;
            let length = usize::try_from(reader.int()?).ok()?;
            let body = reader.take(length)?.to_vec();
            Some(Attribute { name, body })
        })
        .collect()
}

pub(super) fn write_attributes(attributes: &[Attribute], out: &mut Vec<u8>) -> Option<()> {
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
    pub(super) fn new(version: u32, name: &str, parent: &str) -> Option<Self> {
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

    pub(super) fn read(bytes: &[u8]) -> Option<Self> {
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

    pub(super) fn write(&self) -> Option<Vec<u8>> {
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

    pub(super) fn name(&self) -> Option<&str> {
        self.pool.class(self.this)
    }

    /// The attribute of that name among `attributes`.
    pub(super) fn attribute<'a>(
        &self,
        attributes: &'a [Attribute],
        name: &str,
    ) -> Option<&'a Attribute> {
        attributes
            .iter()
            .find(|found| self.pool.text(found.name) == Some(name))
    }

    /// The name and descriptor of a field or method.
    pub(super) fn signature(&self, item: &Item) -> Option<(&str, &str)> {
        Some((self.pool.text(item.name)?, self.pool.text(item.descriptor)?))
    }
}
