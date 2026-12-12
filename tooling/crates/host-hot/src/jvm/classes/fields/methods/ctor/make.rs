//! The generated parts of a constructor that moved: its two bodies, run as nest mates of the
//! class, and the factory that calls them. The first body does what the constructor does before
//! the superclass's constructor is called, and answers the arguments of that call; the second does
//! all that follows it.

use std::collections::BTreeMap;

use crate::jvm::classes::fields::bytecode::class_file::{
    Attribute, ClassFile, Item, Pool, Reference,
};
use crate::jvm::classes::fields::bytecode::frames;
use crate::jvm::classes::fields::bytecode::instructions::{opcodes, parameters, width, Code};
use crate::jvm::classes::fields::initial::code_of;
use crate::jvm::classes::fields::methods::body;
use crate::jvm::classes::fields::methods::ctor::{
    layout, Ctor, Layout, Started, INITIALIZER, MAKE,
};
use crate::jvm::classes::fields::methods::plan::Moves;
use crate::jvm::classes::fields::methods::side;
use crate::jvm::classes::fields::names::CONSTRUCTORS_CLASS;
use crate::jvm::classes::fields::plan::Classes;
use crate::jvm::classes::fields::Rewritten;

const OBJECT: &str = "java/lang/Object";
const OBJECT_ARRAY: &str = "[Ljava/lang/Object;";
const ALLOCATE: &str = "allocate";
const CONSTRUCT: &str = "construct";
const THROUGH: &str = "through";
const ALLOCATE_DESCRIPTOR: &str =
    "(Ljava/lang/Class;Ljava/lang/String;[Ljava/lang/Object;)Ljava/lang/Object;";
const PUBLIC_SYNTHETIC_SUPER: u16 = 0x1021;
const PUBLIC_STATIC_SYNTHETIC: u16 = 0x1009;
/// What the code that packs the arguments needs of the stack: the array, an index, a long and its
/// box.
const PACK_STACK: u16 = 6;
/// What the factory needs beside its arguments.
const FACTORY_STACK: usize = 4;
const FACTORY_LOCALS: usize = 4;
/// The two nulls that stand for what the sites no longer make.
const PLACEHOLDERS: usize = 2;
/// The most arguments a `bipush` counts.
const MOST_ARGUMENTS: usize = 100;

/// How a value of a type is stored, loaded and boxed.
struct Kind {
    store: u8,
    load: u8,
    boxed: Option<(&'static str, &'static str)>,
}

fn kind_of(parameter: &str) -> Kind {
    let (store, load) = match parameter {
        "J" => (opcodes::LSTORE, opcodes::LLOAD),
        "F" => (opcodes::FSTORE, opcodes::FLOAD),
        "D" => (opcodes::DSTORE, opcodes::DLOAD),
        "I" | "Z" | "B" | "C" | "S" => (opcodes::ISTORE, opcodes::ILOAD),
        _ => (opcodes::ASTORE, opcodes::ALOAD),
    };
    let boxed = match parameter {
        "Z" => Some(("java/lang/Boolean", "(Z)Ljava/lang/Boolean;")),
        "B" => Some(("java/lang/Byte", "(B)Ljava/lang/Byte;")),
        "C" => Some(("java/lang/Character", "(C)Ljava/lang/Character;")),
        "S" => Some(("java/lang/Short", "(S)Ljava/lang/Short;")),
        "I" => Some(("java/lang/Integer", "(I)Ljava/lang/Integer;")),
        "J" => Some(("java/lang/Long", "(J)Ljava/lang/Long;")),
        "F" => Some(("java/lang/Float", "(F)Ljava/lang/Float;")),
        "D" => Some(("java/lang/Double", "(D)Ljava/lang/Double;")),
        _ => None,
    };
    Kind { store, load, boxed }
}

fn local(opcode: u8, slot: usize) -> Option<[u8; 2]> {
    Some([opcode, u8::try_from(slot).ok()?])
}

/// The code that takes the values of `parameters` off the stack into an array of objects, which it
/// returns. It keeps them in the locals from `base`.
fn pack(pool: &mut Pool, parameters: &[&str], base: usize) -> Option<(Vec<u8>, usize)> {
    let is_too_many = parameters.len() > MOST_ARGUMENTS;
    if is_too_many {
        return None;
    }
    let mut slots = Vec::new();
    let mut next = base;
    for parameter in parameters {
        slots.push(next);
        next += width(parameter);
    }
    let array = next;
    let object = pool.add_class(OBJECT)?;
    let mut bytes = Vec::new();
    for (parameter, slot) in parameters.iter().zip(&slots).rev() {
        bytes.extend(local(kind_of(parameter).store, *slot)?);
    }
    let count = u8::try_from(parameters.len()).ok()?;
    let [high, low] = object.to_be_bytes();
    bytes.extend([opcodes::BIPUSH, count, opcodes::ANEWARRAY, high, low]);
    bytes.extend(local(opcodes::ASTORE, array)?);
    for (i, (parameter, slot)) in parameters.iter().zip(&slots).enumerate() {
        let kind = kind_of(parameter);
        bytes.extend(local(opcodes::ALOAD, array)?);
        bytes.extend([opcodes::BIPUSH, u8::try_from(i).ok()?]);
        bytes.extend(local(kind.load, *slot)?);
        if let Some((owner, descriptor)) = kind.boxed {
            let valueof = pool.add_method(Reference {
                owner,
                name: "valueOf",
                descriptor,
            })?;
            let [high, low] = valueof.to_be_bytes();
            bytes.extend([opcodes::INVOKESTATIC, high, low]);
        }
        bytes.push(opcodes::AASTORE);
    }
    bytes.extend(local(opcodes::ALOAD, array)?);
    bytes.push(opcodes::ARETURN);
    Some((bytes, array + 1))
}

/// The loads of `parameters` from the locals from `first`.
fn loads(parameters: &[&str], first: usize) -> Option<Vec<u8>> {
    let mut bytes = Vec::new();
    let mut slot = first;
    for parameter in parameters {
        bytes.extend(local(kind_of(parameter).load, slot)?);
        slot += width(parameter);
    }
    Some(bytes)
}

fn call(pool: &mut Pool, owner: &str, descriptor: &str, name: &str) -> Option<[u8; 3]> {
    let index = pool.add_method(Reference {
        owner,
        name,
        descriptor,
    })?;
    let [high, low] = index.to_be_bytes();
    Some([opcodes::INVOKESTATIC, high, low])
}

/// The factory: `make(null, null, arguments)` starts the object, then runs the rest.
fn factory(version: u32, ctor: &Ctor, taken: &[&str]) -> Option<Vec<u8>> {
    let mut class = ClassFile::new(version, &ctor.factory(), OBJECT)?;
    class.access = PUBLIC_SYNTHETIC_SUPER;
    let own = format!("L{};", ctor.owner);
    let described = taken.concat();
    let arguments = format!("({own}{described}){OBJECT_ARRAY}");
    let rest = format!("({own}{described})V");
    let slots: usize = taken.iter().map(|parameter| width(parameter)).sum();
    let first = PLACEHOLDERS;
    let (array, made) = (first + slots, first + slots + 1);
    let mut bytes = vec![opcodes::ACONST_NULL];
    bytes.extend(loads(taken, first)?);
    bytes.extend(call(
        &mut class.pool,
        &ctor.arguments_side(),
        &arguments,
        side::CALL,
    )?);
    bytes.extend(local(opcodes::ASTORE, array)?);
    let owner_class = class.pool.add_class(&ctor.owner)?;
    let (method, text) = match &ctor.started {
        Started::Parent(descriptor) => (ALLOCATE, descriptor.clone()),
        Started::This {
            factory: Some(name),
            ..
        } => (THROUGH, name.replace('/', ".")),
        Started::This { descriptor, .. } => (CONSTRUCT, descriptor.clone()),
    };
    let started_text = class.pool.add_string(&text)?;
    for index in [owner_class, started_text] {
        let [high, low] = index.to_be_bytes();
        bytes.extend([opcodes::LDC_W, high, low]);
    }
    bytes.extend(local(opcodes::ALOAD, array)?);
    bytes.extend(call(
        &mut class.pool,
        CONSTRUCTORS_CLASS,
        ALLOCATE_DESCRIPTOR,
        method,
    )?);
    let [high, low] = owner_class.to_be_bytes();
    bytes.extend([opcodes::CHECKCAST, high, low]);
    bytes.extend(local(opcodes::ASTORE, made)?);
    bytes.extend(local(opcodes::ALOAD, made)?);
    bytes.extend(loads(taken, first)?);
    bytes.extend(call(&mut class.pool, &ctor.rest_side(), &rest, side::CALL)?);
    bytes.extend(local(opcodes::ALOAD, made)?);
    bytes.push(opcodes::ARETURN);
    let code = Code {
        max_stack: u16::try_from(slots + FACTORY_STACK)
            .ok()?
            .max(u16::try_from(FACTORY_STACK + PLACEHOLDERS).ok()?),
        max_locals: u16::try_from(first + slots + FACTORY_LOCALS).ok()?,
        bytes,
        handlers: Vec::new(),
        attributes: Vec::new(),
    };
    let attribute = Attribute {
        name: class.pool.add_text("Code")?,
        body: code.write()?,
    };
    let descriptor = ctor.factory_descriptor()?;
    let item = Item {
        access: PUBLIC_STATIC_SYNTHETIC,
        name: class.pool.add_text(MAKE)?,
        descriptor: class.pool.add_text(&descriptor)?,
        attributes: vec![attribute],
    };
    class.methods.push(item);
    class.write()
}

/// The code of the constructor as its two bodies: the first up to the call of the superclass's
/// constructor, whose arguments it packs, and the second with all of that left out.
fn bodies(class: &ClassFile, code: &Code, laid: &Layout) -> Option<(Code, Code)> {
    let mut before = code.bytes.get(..laid.call)?.to_vec();
    *before.get_mut(laid.receiver)? = opcodes::NOP;
    let mut arguments = Code {
        max_stack: code.max_stack,
        max_locals: code.max_locals,
        bytes: before,
        handlers: Vec::new(),
        attributes: Vec::new(),
    };
    let mut after = code.clone();
    if laid.is_branching_before {
        let is_table = |found: &Attribute| class.pool.text(found.name) == Some("StackMapTable");
        let table = code.attributes.iter().find(|found| is_table(found))?;
        arguments.attributes.push(Attribute {
            name: table.name,
            body: frames::unstarted(&table.body)?,
        });
        after.attributes.retain(|found| !is_table(found));
    }
    after.bytes.get_mut(..laid.call_end)?.fill(opcodes::NOP);
    Some((arguments, after))
}

fn made(moves: &Moves, classes: &Classes, ctor: &Ctor, result: &mut Rewritten) -> Option<()> {
    let class = classes.get(&ctor.owner)?;
    let method = class
        .methods
        .iter()
        .find(|found| class.signature(found) == Some((INITIALIZER, ctor.descriptor.as_str())))?;
    let code = code_of(class, method)?;
    let laid = layout(class, &code, &ctor.descriptor)?;
    let (taken, _) = parameters(&ctor.descriptor)?;
    let (started, _) = parameters(ctor.started.descriptor())?;
    let (before, after) = bodies(class, &code, &laid)?;
    let own = format!("L{};", ctor.owner);
    let described = taken.concat();
    let arguments_descriptor = format!("({own}{described}){OBJECT_ARRAY}");
    let rest_descriptor = format!("({own}{described})V");
    let pack_with = |moved: &mut ClassFile, code: &mut Code| {
        let (bytes, locals) = pack(&mut moved.pool, &started, usize::from(code.max_locals))?;
        code.bytes.extend(bytes);
        code.max_locals = u16::try_from(locals).ok()?;
        code.max_stack = code.max_stack.checked_add(PACK_STACK)?;
        Some(())
    };
    let first = body::encode(
        class,
        before,
        &arguments_descriptor,
        (&moves.index, &mut *result),
        &pack_with,
    )?;
    let rest = body::encode(
        class,
        after,
        &rest_descriptor,
        (&moves.index, &mut *result),
        &|_, _| Some(()),
    )?;
    let version = class.version;
    let sides = [
        (ctor.arguments_side(), arguments_descriptor, first),
        (ctor.rest_side(), rest_descriptor, rest),
    ];
    for (name, descriptor, chunks) in sides {
        let bytes = side::direct_class(version, &name, &descriptor, (&ctor.owner, &chunks))?;
        result.entries.insert(format!("{name}.class"), bytes);
    }
    let factory = factory(version, ctor, &taken)?;
    result
        .entries
        .insert(format!("{}.class", ctor.factory()), factory);
    Some(())
}

/// Writes the classes of every moved constructor; answers the classes whose constructor could not
/// move.
pub(in crate::jvm::classes::fields::methods) fn write(
    moves: &Moves,
    classes: &Classes,
    result: &mut Rewritten,
) -> BTreeMap<String, String> {
    let mut failed = BTreeMap::new();
    for ctor in moves.ctors.values() {
        if made(moves, classes, ctor, result).is_none() {
            let reason = "has a new constructor that cannot be moved".to_owned();
            failed.insert(ctor.owner.clone(), reason);
        }
    }
    failed
}
