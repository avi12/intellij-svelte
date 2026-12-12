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

const LINED_TEXTS: [&str; 6] = [
    "p/A",
    "java/lang/Object",
    "m",
    "()V",
    "Code",
    "LineNumberTable",
];
/// The constants of [`lined_class`] by their place in the pool.
const LINED_COUNT: u16 = 9;
const LINED_THIS: u16 = 7;
const LINED_SUPER: u16 = 8;
const LINED_NAME: u16 = 3;
const LINED_DESCRIPTOR: u16 = 4;
const LINED_CODE: u16 = 5;
const LINED_LINES: u16 = 6;

/// The bytecode of a method that returns, and of one that does nothing first.
pub(super) const RETURNS: &[u8] = &[0xB1];
pub(super) const IDLES_THEN_RETURNS: &[u8] = &[0x00, 0xB1];
/// Where the lines of a method start: at the top of the file, and after a comment moved them.
pub(super) const LINES_AT_TOP: &[(u16, u16)] = &[(0, 3)];
pub(super) const LINES_MOVED_DOWN: &[(u16, u16)] = &[(0, 9), (1, 10)];

/// `p/A` with a method `m` whose code is `code` and whose lines are `lines`, each a start and a
/// line.
pub(super) fn lined_class(code: &[u8], lines: &[(u16, u16)]) -> Vec<u8> {
    let mut bytes = HEADER.to_vec();
    // Eight constants: six texts, then two classes over the first two
    bytes.extend(LINED_COUNT.to_be_bytes());
    for text in LINED_TEXTS {
        bytes.push(TEXT);
        bytes.extend(u16::try_from(text.len()).unwrap().to_be_bytes());
        bytes.extend(text.as_bytes());
    }
    for text in [1_u16, 2] {
        bytes.push(CLASS);
        bytes.extend(text.to_be_bytes());
    }
    // Access, this, super, no interfaces, no fields, one method
    for value in [1_u16, LINED_THIS, LINED_SUPER, 0, 0, 1] {
        bytes.extend(value.to_be_bytes());
    }
    let mut table = u16::try_from(lines.len()).unwrap().to_be_bytes().to_vec();
    for (start, line) in lines {
        table.extend(start.to_be_bytes());
        table.extend(line.to_be_bytes());
    }
    // One stack slot, one local
    let mut body = vec![0, 1, 0, 1];
    body.extend(u32::try_from(code.len()).unwrap().to_be_bytes());
    body.extend(code);
    // No handlers, one attribute: the lines
    body.extend([0, 0, 0, 1]);
    body.extend(LINED_LINES.to_be_bytes());
    body.extend(u32::try_from(table.len()).unwrap().to_be_bytes());
    body.extend(table);
    // Access, name, descriptor, one attribute: the code
    for value in [1_u16, LINED_NAME, LINED_DESCRIPTOR, 1, LINED_CODE] {
        bytes.extend(value.to_be_bytes());
    }
    bytes.extend(u32::try_from(body.len()).unwrap().to_be_bytes());
    bytes.extend(body);
    bytes.extend([0, 0]);
    bytes
}
