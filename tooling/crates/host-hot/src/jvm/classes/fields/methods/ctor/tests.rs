//! Constructors that move, on classes shaped as Kotlin writes a class whose arguments have
//! defaults; the host's `HotConstructorsTest` runs compiled Java ones in a redefined JVM.

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item, Reference};
use crate::jvm::classes::fields::bytecode::frames::{self, Frame, Type};
use crate::jvm::classes::fields::bytecode::instructions::{opcodes, Code};
use crate::jvm::classes::fields::names::GENERATED_MARK;
use crate::jvm::classes::fields::rewrite;
use crate::jvm::classes::hold::split;
use crate::jvm::classes::jar::Entries;

const FRAME_SLOTS: u16 = 3;

const OWNER: &str = "p/C";
const ENTRY: &str = "p/C.class";
const JAVA_21: u32 = 65;
const PUBLIC_SUPER: u16 = 0x0021;
const UNINITIALIZED_THIS: u8 = 6;
const INTEGER: u8 = 1;
/// Where `aload_0` is in the constructor of the defaults, past the test of the mask.
const ILOAD_1: u8 = 0x1b;
const ILOAD_2: u8 = 0x1c;
const ICONST_0: u8 = 0x03;
const ICONST_1: u8 = 0x04;
const ISTORE_1: u8 = 0x3c;
const RECEIVER: usize = 8;

fn call(class: &mut ClassFile, owner: &str, descriptor: &str) -> [u8; 3] {
    let index = class
        .pool
        .add_method(Reference {
            owner,
            name: "<init>",
            descriptor,
        })
        .unwrap();
    let [high, low] = index.to_be_bytes();
    [opcodes::INVOKESPECIAL, high, low]
}

fn constructor(class: &mut ClassFile, descriptor: &str, bytes: Vec<u8>, table: Option<Vec<u8>>) {
    let attributes = table
        .map(|body| Attribute {
            name: class.pool.add_text("StackMapTable").unwrap(),
            body,
        })
        .into_iter()
        .collect();
    let code = Code {
        max_stack: FRAME_SLOTS,
        max_locals: FRAME_SLOTS,
        bytes,
        handlers: Vec::new(),
        attributes,
    };
    let attribute = Attribute {
        name: class.pool.add_text("Code").unwrap(),
        body: code.write().unwrap(),
    };
    let item = Item {
        access: 1,
        name: class.pool.add_text("<init>").unwrap(),
        descriptor: class.pool.add_text(descriptor).unwrap(),
        attributes: vec![attribute],
    };
    class.methods.push(item);
}

fn plain(class: &mut ClassFile) -> Vec<u8> {
    let mut bytes = vec![opcodes::ALOAD_0];
    bytes.extend(call(class, "java/lang/Object", "()V"));
    bytes.push(opcodes::RETURN);
    bytes
}

/// `class C { C() }`, as it runs.
fn before() -> Entries {
    let mut class = ClassFile::new(JAVA_21, OWNER, "java/lang/Object").unwrap();
    class.access = PUBLIC_SUPER;
    let bytes = plain(&mut class);
    constructor(&mut class, "()V", bytes, None);
    Entries::from([(ENTRY.to_owned(), class.write().unwrap())])
}

/// `class C(a: Int = 0)`: the constructor of `a`, the one of the defaults that tests the mask, and
/// the `C()` that calls it, which the running class has too.
fn after() -> Entries {
    let mut class = ClassFile::new(JAVA_21, OWNER, "java/lang/Object").unwrap();
    class.access = PUBLIC_SUPER;
    let primary = plain(&mut class);
    constructor(&mut class, "(I)V", primary, None);
    let own = call(&mut class, OWNER, "(I)V");
    let mut defaults = vec![
        ILOAD_2,
        ICONST_1,
        opcodes::IAND,
        opcodes::IFEQ,
        0,
        5,
        ICONST_0,
        ISTORE_1,
        opcodes::ALOAD_0,
        ILOAD_1,
    ];
    defaults.extend(own);
    defaults.push(opcodes::RETURN);
    let table = frames::write(&[Frame {
        offset: RECEIVER,
        locals: vec![
            Type::Simple(UNINITIALIZED_THIS),
            Type::Simple(INTEGER),
            Type::Simple(INTEGER),
        ],
        stack: Vec::new(),
    }])
    .unwrap();
    constructor(&mut class, "(II)V", defaults, Some(table));
    let marked = call(&mut class, OWNER, "(II)V");
    let mut empty = vec![opcodes::ALOAD_0, ICONST_0, ICONST_1];
    empty.extend(marked);
    empty.push(opcodes::RETURN);
    constructor(&mut class, "()V", empty, None);
    Entries::from([(ENTRY.to_owned(), class.write().unwrap())])
}

#[test]
fn a_class_that_gains_the_constructors_of_default_arguments_is_swapped_not_held() {
    let running = rewrite(&before(), &Entries::new()).entries;
    let edited = after();

    let result = rewrite(&edited, &running);
    let found = split(&running, &edited, true);

    assert!(result.blocked.is_empty(), "{:?}", result.blocked);
    assert!(found.held.is_empty(), "{:?}", found.held);
    let factories = result
        .entries
        .keys()
        .filter(|entry| entry.contains(&format!("{GENERATED_MARK}n")))
        .count();
    // The two that are new, and the one the class had: it calls a constructor the class lacks
    assert_eq!(factories, 3, "{:?}", result.entries.keys());
}

#[test]
fn a_constructor_whose_code_moved_leaves_a_stub_that_calls_nothing() {
    let running = rewrite(&before(), &Entries::new()).entries;

    let result = rewrite(&after(), &running);

    let class = ClassFile::read(result.entries.get(ENTRY).unwrap()).unwrap();
    let kept = class
        .methods
        .iter()
        .find(|item| class.signature(item) == Some(("<init>", "()V")))
        .unwrap();
    let code = Code::read(&class.attribute(&kept.attributes, "Code").unwrap().body).unwrap();
    // The JVM refuses a class that calls `<init>` in any other way than `invokespecial` does
    assert_eq!(code.bytes, [opcodes::ACONST_NULL, opcodes::ATHROW]);
}
