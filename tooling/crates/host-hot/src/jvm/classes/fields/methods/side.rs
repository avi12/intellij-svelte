//! The generated classes the rewritten code calls: each has one `call` that is an `invokedynamic`
//! into the host's runtime (`host/src/hot`), which defines the moved bodies. Their names do not
//! depend on the bodies, which may call each other, and a changed body redefines them.

use std::collections::BTreeMap;

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item, Reference};
use crate::jvm::classes::fields::bytecode::instructions::{opcodes, parameters, width, Code};
use crate::jvm::classes::fields::methods::index::Signature;
use crate::jvm::classes::fields::methods::plan::{direct_side, family_side, received, Moves};
use crate::jvm::classes::fields::methods::{body, ctor, Method};
use crate::jvm::classes::fields::names::{self, METHOD_CLASS};
use crate::jvm::classes::fields::plan::Classes;
use crate::jvm::classes::fields::Rewritten;

pub(super) const CALL: &str = "call";
const PUBLIC_SYNTHETIC_SUPER: u16 = 0x1021;
const PUBLIC_STATIC_SYNTHETIC: u16 = 0x1009;
/// What starts the entry of a class in the table of a family: no base64 text holds it.
const ENTRY_MARK: char = '@';
const BOOTSTRAP: &str =
    "(Ljava/lang/invoke/MethodHandles$Lookup;Ljava/lang/String;Ljava/lang/invoke/MethodType;";
const CALL_SITE: &str = "Ljava/lang/invoke/CallSite;";
/// Slots a stack needs beyond the arguments, for a long or double that is returned.
const RETURNED_SLOTS: usize = 2;

/// What a nest mate asks the owner to do for it.
#[derive(Debug, Clone, Copy)]
pub(super) enum Access {
    Super,
    Virtual,
    Static,
    Get,
    Set,
    GetStatic,
    SetStatic,
}

impl Access {
    /// The name the runtime knows it by.
    fn kind(self) -> &'static str {
        match self {
            Self::Super => "super",
            Self::Virtual => "virtual",
            Self::Static => "static",
            Self::Get => "get",
            Self::Set => "set",
            Self::GetStatic => "getStatic",
            Self::SetStatic => "setStatic",
        }
    }

    fn descriptor(self, caller: &str, member: &str) -> String {
        match self {
            Self::Super | Self::Virtual => received(caller, member),
            Self::Static => member.to_owned(),
            Self::Get => format!("(L{caller};){member}"),
            Self::Set => format!("(L{caller};{member})V"),
            Self::GetStatic => format!("(){member}"),
            Self::SetStatic => format!("({member})V"),
        }
    }
}

/// A constant the bootstrap method is given.
enum Argument<'a> {
    Class(&'a str),
    Text(&'a str),
}

/// Loads every argument of a method that takes `descriptor`, `this` first unless static, and says
/// how many slots they take.
pub(super) fn loads(descriptor: &str, is_static: bool) -> Option<(Vec<u8>, usize)> {
    let (taken, _) = parameters(descriptor)?;
    let mut bytes = Vec::new();
    let mut slot = 0;
    if !is_static {
        bytes.push(opcodes::ALOAD_0);
        slot = 1;
    }
    for parameter in taken {
        let opcode = match parameter {
            "J" => opcodes::LLOAD,
            "F" => opcodes::FLOAD,
            "D" => opcodes::DLOAD,
            "I" | "Z" | "B" | "C" | "S" => opcodes::ILOAD,
            _ => opcodes::ALOAD,
        };
        bytes.extend([opcode, u8::try_from(slot).ok()?]);
        slot += width(parameter);
    }
    Some((bytes, slot))
}

pub(super) fn returns(descriptor: &str) -> Option<u8> {
    let (_, returned) = parameters(descriptor)?;
    Some(match returned {
        "V" => opcodes::RETURN,
        "J" => opcodes::LRETURN,
        "F" => opcodes::FRETURN,
        "D" => opcodes::DRETURN,
        "I" | "Z" | "B" | "C" | "S" => opcodes::IRETURN,
        _ => opcodes::ARETURN,
    })
}

/// A `Code` attribute without branches, and so without stack map frames.
pub(super) fn straight(class: &mut ClassFile, bytes: Vec<u8>, slots: usize) -> Option<Attribute> {
    let code = Code {
        max_stack: u16::try_from(slots.max(1) + RETURNED_SLOTS).ok()?,
        max_locals: u16::try_from(slots).ok()?,
        bytes,
        handlers: Vec::new(),
        attributes: Vec::new(),
    };
    Some(Attribute {
        name: class.pool.add_text("Code")?,
        body: code.write()?,
    })
}

/// `static call(..)` that is the bootstrap's `invokedynamic` and returns what it does.
fn generated(
    version: u32,
    name: &str,
    descriptor: &str,
    bootstrap: (&str, &str),
    arguments: &[Argument<'_>],
) -> Option<Vec<u8>> {
    let mut class = ClassFile::new(version, name, "java/lang/Object")?;
    class.access = PUBLIC_SYNTHETIC_SUPER;
    let handle = class.pool.add_static_handle(Reference {
        owner: METHOD_CLASS,
        name: bootstrap.0,
        descriptor: &format!("{BOOTSTRAP}{}){CALL_SITE}", bootstrap.1),
    })?;
    let mut table = 1_u16.to_be_bytes().to_vec();
    table.extend(handle.to_be_bytes());
    table.extend(u16::try_from(arguments.len()).ok()?.to_be_bytes());
    for argument in arguments {
        let index = match argument {
            Argument::Class(found) => class.pool.add_class(found)?,
            Argument::Text(found) => class.pool.add_string(found)?,
        };
        table.extend(index.to_be_bytes());
    }
    let dynamic = class.pool.add_invoke_dynamic(0, CALL, descriptor)?;
    let (mut bytes, slots) = loads(descriptor, true)?;
    bytes.push(opcodes::INVOKEDYNAMIC);
    bytes.extend(dynamic.to_be_bytes());
    bytes.extend([0, 0, returns(descriptor)?]);
    let item = Item {
        access: PUBLIC_STATIC_SYNTHETIC,
        name: class.pool.add_text(CALL)?,
        descriptor: class.pool.add_text(descriptor)?,
        attributes: vec![straight(&mut class, bytes, slots)?],
    };
    class.methods.push(item);
    class.attributes.push(Attribute {
        name: class.pool.add_text("BootstrapMethods")?,
        body: table,
    });
    class.write()
}

pub(super) struct Bridge {
    pub(super) class: String,
    pub(super) descriptor: String,
    pub(super) bytes: Vec<u8>,
}

/// The class through which a nest mate of `caller` reaches `used`, as owner, name and descriptor.
pub(super) fn bridge(
    version: u32,
    caller: &str,
    access: Access,
    used: &(String, String, String),
) -> Option<Bridge> {
    let (owner, name, member) = used;
    let descriptor = access.descriptor(caller, member);
    let kind = access.kind();
    let class = names::bridge(caller, kind, name, &format!("{owner}{member}"));
    let arguments = [
        Argument::Class(caller),
        Argument::Text(kind),
        Argument::Class(owner),
        Argument::Text(name),
    ];
    let bootstrap = ("member", "[Ljava/lang/Object;");
    let bytes = generated(version, &class, &descriptor, bootstrap, &arguments)?;
    Some(Bridge {
        class,
        descriptor,
        bytes,
    })
}

type Bodies = BTreeMap<Method, Vec<String>>;

fn bodies(moves: &Moves, classes: &Classes, result: &mut Rewritten) -> Bodies {
    moves
        .direct
        .iter()
        .filter_map(|method| {
            let class = classes.get(&method.0)?;
            let found = body::chunks(class, &method.1, &moves.index, result)?;
            Some((method.clone(), found))
        })
        .collect()
}

/// The class whose `call` runs the one body of `owner` that the nest mate holds in `chunks`.
pub(super) fn direct_class(
    version: u32,
    name: &str,
    descriptor: &str,
    body: (&str, &[String]),
) -> Option<Vec<u8>> {
    let (owner, chunks) = body;
    let arguments: Vec<Argument<'_>> = std::iter::once(Argument::Class(owner))
        .chain(chunks.iter().map(|chunk| Argument::Text(chunk)))
        .collect();
    let taken = "Ljava/lang/Class;[Ljava/lang/String;";
    generated(version, name, descriptor, ("direct", taken), &arguments)
}

fn direct(moves: &Moves, method: &Method, chunks: &[String]) -> Option<(String, Vec<u8>)> {
    let side = direct_side(&moves.index, method);
    let version = moves.index.classes.get(&method.0)?.version;
    let bytes = direct_class(version, &side.class, &side.descriptor, (&method.0, chunks))?;
    Some((side.class, bytes))
}

fn family(
    moves: &Moves,
    bodies: &Bodies,
    root: &str,
    signature: &Signature,
    entries: impl Iterator<Item = String>,
) -> Option<(String, Vec<u8>)> {
    let side = family_side(root, signature);
    let version = moves.index.classes.get(root)?.version;
    let mut texts = vec![signature.0.clone()];
    for entry in entries {
        texts.push(format!("{ENTRY_MARK}{}", entry.replace('/', ".")));
        texts.extend(bodies.get(&(entry, signature.clone()))?.iter().cloned());
    }
    let arguments: Vec<Argument<'_>> = texts.iter().map(|text| Argument::Text(text)).collect();
    let taken = "Ljava/lang/String;[Ljava/lang/String;";
    let bytes = generated(
        version,
        &side.class,
        &side.descriptor,
        ("dispatch", taken),
        &arguments,
    )?;
    Some((side.class, bytes))
}

/// Writes the class of every body and family; answers the classes whose methods could not move.
pub(super) fn write(
    moves: &Moves,
    classes: &Classes,
    result: &mut Rewritten,
) -> BTreeMap<String, String> {
    let bodies = bodies(moves, classes, result);
    let mut failed = ctor::write(moves, classes, result);
    let mut keep = |owner: &str, made: Option<(String, Vec<u8>)>| {
        let Some((class, bytes)) = made else {
            let reason = "has a new method that cannot be moved".to_owned();
            failed.insert(owner.to_owned(), reason);
            return;
        };
        result.entries.insert(format!("{class}.class"), bytes);
    };
    for method in &moves.direct {
        let made = bodies
            .get(method)
            .and_then(|chunks| direct(moves, method, chunks));
        keep(&method.0, made);
    }
    for ((root, signature), entries) in &moves.families {
        let made = family(moves, &bodies, root, signature, entries.iter().cloned());
        keep(root, made);
    }
    failed
}
