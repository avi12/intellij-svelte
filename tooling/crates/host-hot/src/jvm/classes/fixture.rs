//! Builds the class files the tests split, so they need no Java.

/// A class to write: its methods and the methods it calls.
pub(super) struct Source {
    pub(super) name: &'static str,
    pub(super) methods: &'static [&'static str],
    pub(super) calls: &'static [(&'static str, &'static str)],
    /// Stands for the method bodies: other bytes, same shape.
    pub(super) body: u32,
    /// The fields, each with its access flags, and [`CONSTANT`] for one with a constant value.
    pub(super) fields: &'static [(&'static str, u16)],
}

/// Marks a field of a [`Source`] as one the compiler inlines. No access flag of a field uses it.
pub(super) const CONSTANT: u16 = 0x8000;

/// Constant pool tags of the class file format.
const TEXT: u8 = 1;
const INTEGER: u8 = 3;
const CLASS: u8 = 7;
const METHOD: u8 = 10;
const NAME_AND_TYPE: u8 = 12;
/// The magic number, then the minor and the major version.
const HEADER: [u8; 8] = [0xCA, 0xFE, 0xBA, 0xBE, 0, 0, 0, 65];

struct Pool(Vec<Vec<u8>>);

impl Pool {
    fn add(&mut self, constant: Vec<u8>) -> u16 {
        self.0.push(constant);
        u16::try_from(self.0.len()).unwrap()
    }

    fn text(&mut self, text: &str) -> u16 {
        let mut constant = vec![TEXT];
        constant.extend(u16::try_from(text.len()).unwrap().to_be_bytes());
        constant.extend(text.as_bytes());
        self.add(constant)
    }

    fn pair(&mut self, tag: u8, first: u16, second: Option<u16>) -> u16 {
        let mut constant = vec![tag];
        constant.extend(first.to_be_bytes());
        constant.extend(second.into_iter().flat_map(u16::to_be_bytes));
        self.add(constant)
    }

    fn class(&mut self, name: &str) -> u16 {
        let text = self.text(name);
        self.pair(CLASS, text, None)
    }
}

pub(super) fn class_file(source: &Source) -> Vec<u8> {
    class_file_as(source, 1, &[])
}

/// `source` with these access flags, implementing these interfaces.
pub(super) fn class_file_as(source: &Source, access: u16, interfaces: &[&str]) -> Vec<u8> {
    let mut pool = Pool(Vec::new());
    let this = pool.class(source.name);
    let parent = pool.class("java/lang/Object");
    let interface_classes: Vec<u16> = interfaces.iter().map(|name| pool.class(name)).collect();
    let descriptor = pool.text("()V");
    let methods: Vec<u16> = source.methods.iter().map(|name| pool.text(name)).collect();
    let int = pool.text("I");
    let fields: Vec<(u16, u16)> = source
        .fields
        .iter()
        .map(|(name, access)| (pool.text(name), *access))
        .collect();
    for (owner, method) in source.calls {
        let owner = pool.class(owner);
        let name = pool.text(method);
        let member = pool.pair(NAME_AND_TYPE, name, Some(descriptor));
        pool.pair(METHOD, owner, Some(member));
    }
    let mut body = vec![INTEGER];
    body.extend(source.body.to_be_bytes());
    let value = pool.add(body);
    let constant_value = pool.text("ConstantValue");
    let mut bytes = HEADER.to_vec();
    bytes.extend(u16::try_from(pool.0.len() + 1).unwrap().to_be_bytes());
    bytes.extend(pool.0.concat());
    let count = u16::try_from(methods.len()).unwrap();
    let field_count = u16::try_from(fields.len()).unwrap();
    // Access, this, super, the interfaces, the fields, the methods
    let interface_count = u16::try_from(interface_classes.len()).unwrap();
    for value in [access, this, parent, interface_count]
        .into_iter()
        .chain(interface_classes)
        .chain([field_count])
    {
        bytes.extend(value.to_be_bytes());
    }
    for (name, access) in fields {
        let is_constant = access & CONSTANT != 0;
        for item in [access & !CONSTANT, name, int, u16::from(is_constant)] {
            bytes.extend(item.to_be_bytes());
        }
        if is_constant {
            bytes.extend(constant_value.to_be_bytes());
            bytes.extend([0, 0, 0, 2]);
            bytes.extend(value.to_be_bytes());
        }
    }
    bytes.extend(count.to_be_bytes());
    for method in methods {
        for value in [1, method, descriptor, 0] {
            bytes.extend(value.to_be_bytes());
        }
    }
    bytes.extend([0, 0]);
    bytes
}
