//! As much of a class file as redefinition and linking depend on.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::FIELDS_ATTRIBUTE;

pub(super) mod behaviour;
pub(super) mod pool;

use pool::{described, Constant, Pool, Reader};

const MAGIC: u32 = 0xCAFE_BABE;
pub(super) const ACC_PUBLIC: u16 = 0x0001;
pub(super) const ACC_PRIVATE: u16 = 0x0002;
pub(super) const ACC_PROTECTED: u16 = 0x0004;
pub(super) const ACC_STATIC: u16 = 0x0008;
pub(super) const ACC_FINAL: u16 = 0x0010;
/// Set on an enum and on its constants.
pub(super) const ACC_ENUM: u16 = 0x4000;
pub(super) const ACC_INTERFACE: u16 = 0x0200;
pub(super) const ACC_ABSTRACT: u16 = 0x0400;
/// The attributes redefinition refuses to see changed.
const FIXED_ATTRIBUTES: [&str; 4] = ["NestHost", "NestMembers", "Record", "PermittedSubclasses"];

/// A field (whose descriptor has no `(`) or a method, by name and descriptor.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub(super) struct Member {
    pub(super) name: String,
    pub(super) descriptor: String,
}

/// What may not change in a class that is redefined.
#[derive(Debug, Default, PartialEq, Eq)]
pub(super) struct Shape {
    pub(super) access: u16,
    pub(super) parent: Option<String>,
    pub(super) interfaces: Vec<String>,
    /// Every member with its access flags.
    pub(super) members: BTreeMap<Member, u16>,
    pub(super) fixed: BTreeMap<String, BTreeSet<String>>,
}

#[derive(Debug, Default)]
pub(super) struct Class {
    pub(super) shape: Shape,
    /// The members the code names, with the class each is named on.
    pub(super) references: BTreeSet<(String, Member)>,
    /// Every class named anywhere in the constant pool or a signature.
    pub(super) types: BTreeSet<String>,
    /// The interfaces lambdas are made of.
    pub(super) lambdas: BTreeSet<String>,
    /// The fields the sources declare of a class the development rewrite moved them out of, each
    /// with whether some living object may not have it.
    pub(super) declared: Option<Vec<(Member, bool)>>,
}

/// A class constant's name: an array class names its element's.
fn named(name: &str) -> Option<&str> {
    if !name.starts_with('[') {
        return Some(name);
    }
    described(name).next()
}

fn collect(pool: &Pool, class: &mut Class) {
    for constant in pool.constants() {
        match constant {
            Constant::Class(name) => {
                let found = pool.text(*name).and_then(named);
                class.types.extend(found.map(str::to_owned));
            }
            Constant::Reference(owner, member) => {
                let reference = pool.class(*owner).zip(pool.member(*member));
                class
                    .references
                    .extend(reference.map(|(owner, member)| (owner.to_owned(), member)));
            }
            Constant::NameAndType(_, descriptor) | Constant::MethodType(descriptor) => {
                let descriptor = pool.text(*descriptor).unwrap_or_default();
                class.types.extend(described(descriptor).map(str::to_owned));
            }
            Constant::InvokeDynamic(member) => {
                let made = pool.member(*member).and_then(|member| {
                    let (_, returned) = member.descriptor.split_once(')')?;
                    described(returned).next().map(str::to_owned)
                });
                class.lambdas.extend(made);
            }
            Constant::Text(_) | Constant::Other => {}
        }
    }
}

/// Reads one attribute's name and body.
fn attribute<'a, 'p>(reader: &mut Reader<'a>, pool: &'p Pool) -> Option<(&'p str, &'a [u8])> {
    let name = pool.text(reader.short()?)?;
    let length = usize::try_from(reader.int()?).ok()?;
    Some((name, reader.take(length)?))
}

/// The names a fixed attribute lists, resolved so that the order of the constant pool does not
/// matter.
fn fixed_names(pool: &Pool, name: &str, body: &[u8]) -> Option<BTreeSet<String>> {
    let mut reader = Reader(body);
    let mut names = BTreeSet::new();
    let is_single = name == "NestHost";
    let count = if is_single { 1 } else { reader.short()? };
    for _ in 0..count {
        let index = reader.short()?;
        let is_class_list = name != "Record";
        if is_class_list {
            names.insert(pool.class(index)?.to_owned());
            continue;
        }
        let descriptor = pool.text(reader.short()?)?;
        names.insert(format!("{}:{descriptor}", pool.text(index)?));
        for _ in 0..reader.short()? {
            attribute(&mut reader, pool)?;
        }
    }
    Some(names)
}

/// The fields, or the methods.
fn members(reader: &mut Reader<'_>, pool: &Pool, class: &mut Class) -> Option<()> {
    for _ in 0..reader.short()? {
        let access = reader.short()?;
        let member = Member {
            name: pool.text(reader.short()?)?.to_owned(),
            descriptor: pool.text(reader.short()?)?.to_owned(),
        };
        class
            .types
            .extend(described(&member.descriptor).map(str::to_owned));
        for _ in 0..reader.short()? {
            attribute(reader, pool)?;
        }
        class.shape.members.insert(member, access);
    }
    Some(())
}

/// The list the rewrite leaves: a count, then whether late, the name and the type of each.
fn declared(pool: &Pool, body: &[u8]) -> Option<Vec<(Member, bool)>> {
    let mut reader = Reader(body);
    (0..reader.short()?)
        .map(|_| {
            let is_late = reader.short()? != 0;
            let member = Member {
                name: pool.text(reader.short()?)?.to_owned(),
                descriptor: pool.text(reader.short()?)?.to_owned(),
            };
            Some((member, is_late))
        })
        .collect()
}

/// The class file with each text of its constant pool that `change` answers for replaced.
pub(super) fn rewrite_texts(
    bytes: &[u8],
    change: &dyn Fn(&str) -> Option<String>,
) -> Option<Vec<u8>> {
    let mut reader = Reader(bytes);
    let is_class_file = reader.int()? == MAGIC;
    if !is_class_file {
        return None;
    }
    // The minor and major version
    reader.int()?;
    pool::rewrite(bytes, reader, change)
}

/// The class a file holds, or nothing when it is no class file.
pub(super) fn parse(bytes: &[u8]) -> Option<Class> {
    let mut reader = Reader(bytes);
    let is_class_file = reader.int()? == MAGIC;
    if !is_class_file {
        return None;
    }
    // The minor and major version
    reader.int()?;
    let pool = Pool::read(&mut reader)?;
    let mut class = Class::default();
    class.shape.access = reader.short()?;
    reader.short()?;
    let parent = reader.short()?;
    class.shape.parent = pool.class(parent).map(str::to_owned);
    for _ in 0..reader.short()? {
        let interface = pool.class(reader.short()?)?;
        class.shape.interfaces.push(interface.to_owned());
    }
    members(&mut reader, &pool, &mut class)?;
    members(&mut reader, &pool, &mut class)?;
    for _ in 0..reader.short()? {
        let (name, body) = attribute(&mut reader, &pool)?;
        if FIXED_ATTRIBUTES.contains(&name) {
            let names = fixed_names(&pool, name, body)?;
            class.shape.fixed.insert(name.to_owned(), names);
        }
        let is_field_list = name == FIELDS_ATTRIBUTE;
        if is_field_list {
            class.declared = declared(&pool, body);
        }
    }
    collect(&pool, &mut class);
    Some(class)
}
