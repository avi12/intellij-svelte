//! The method rewrite on classes built here; the host's `HotMethodsTest` runs compiled ones in a
//! redefined JVM.

use std::collections::BTreeSet;

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item, Reference};
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes, Code};
use crate::jvm::classes::fields::names::GENERATED_MARK;
use crate::jvm::classes::fields::{rewrite, Rewritten};
use crate::jvm::classes::hold::split;
use crate::jvm::classes::jar::Entries;

const OWNER: &str = "p/C";
const ENTRY: &str = "p/C.class";
const JAVA_21: u32 = 65;
const PUBLIC: u16 = 0x0001;
const PRIVATE: u16 = 0x0002;
const STATIC_FINAL: u16 = 0x0018;
const RETURN: u8 = 0xb1;

/// A method and the private ones of its class it calls.
struct Declared {
    name: &'static str,
    access: u16,
    calls: &'static [&'static str],
}

fn built(declared: &[Declared]) -> Entries {
    built_as(OWNER, declared)
}

fn built_as(owner: &str, declared: &[Declared]) -> Entries {
    let mut class = ClassFile::new(JAVA_21, owner, "java/lang/Object").unwrap();
    for method in declared {
        let mut bytes = Vec::new();
        for called in method.calls {
            let index = class
                .pool
                .add_method(Reference {
                    owner,
                    name: called,
                    descriptor: "()V",
                })
                .unwrap();
            let [high, low] = index.to_be_bytes();
            bytes.extend([opcodes::ALOAD_0, opcodes::INVOKEVIRTUAL, high, low]);
        }
        bytes.push(RETURN);
        let code = Code {
            max_stack: 1,
            max_locals: 1,
            bytes,
            handlers: Vec::new(),
            attributes: Vec::new(),
        };
        let attribute = Attribute {
            name: class.pool.add_text("Code").unwrap(),
            body: code.write().unwrap(),
        };
        let item = Item {
            access: method.access,
            name: class.pool.add_text(method.name).unwrap(),
            descriptor: class.pool.add_text("()V").unwrap(),
            attributes: vec![attribute],
        };
        class.methods.push(item);
    }
    Entries::from([(format!("{owner}.class"), class.write().unwrap())])
}

fn methods(result: &Rewritten) -> BTreeSet<String> {
    let class = ClassFile::read(result.entries.get(ENTRY).unwrap()).unwrap();
    class
        .methods
        .iter()
        .map(|item| class.signature(item).unwrap().0.to_owned())
        .collect()
}

/// The classes `method` calls statically.
fn called(result: &Rewritten, method: &str) -> Vec<String> {
    let class = ClassFile::read(result.entries.get(ENTRY).unwrap()).unwrap();
    let item = class
        .methods
        .iter()
        .find(|item| class.signature(item).unwrap().0 == method)
        .unwrap();
    let attribute = class.attribute(&item.attributes, "Code").unwrap();
    let code = Code::read(&attribute.body).unwrap();
    decode(&code.bytes)
        .unwrap()
        .iter()
        .filter(|found| found.opcode == opcodes::INVOKESTATIC)
        .map(|found| {
            let used = class.pool.reference(found.index().unwrap()).unwrap();
            used.owner.to_owned()
        })
        .collect()
}

fn run(name: &'static str, calls: &'static [&'static str]) -> Declared {
    Declared {
        name,
        access: PUBLIC,
        calls,
    }
}

fn helper(name: &'static str) -> Declared {
    Declared {
        name,
        access: PRIVATE,
        calls: &[],
    }
}

#[test]
fn an_added_method_leaves_the_running_method_table_as_it_is() {
    let running = rewrite(&built(&[run("run", &[])]), &Entries::new()).entries;
    let edited = built(&[run("run", &["extra"]), helper("extra")]);

    let result = rewrite(&edited, &running);

    assert!(result.blocked.is_empty(), "{:?}", result.blocked);
    assert_eq!(methods(&result), BTreeSet::from(["run".to_owned()]));
    let targets = called(&result, "run");
    assert_eq!(targets.len(), 1);
    assert!(targets.iter().all(|target| target.contains(GENERATED_MARK)));
    for target in targets {
        assert!(result.entries.contains_key(&format!("{target}.class")));
    }
}

#[test]
fn a_removed_method_stays_for_the_frames_that_still_call_it() {
    let old = built(&[run("run", &["gone"]), helper("gone")]);
    let running = rewrite(&old, &Entries::new()).entries;

    let result = rewrite(&built(&[run("run", &[])]), &running);

    assert!(result.blocked.is_empty(), "{:?}", result.blocked);
    let expected = BTreeSet::from(["gone".to_owned(), "run".to_owned()]);
    assert_eq!(methods(&result), expected);
}

/// The built class with one more field: a constant, as `const val` compiles to.
fn with_constant(entries: &Entries, name: &str) -> Entries {
    let mut class = ClassFile::read(entries.get(ENTRY).unwrap()).unwrap();
    let value = class.pool.add_text("ConstantValue").unwrap();
    let held = class.pool.add_text("1").unwrap();
    let item = Item {
        access: STATIC_FINAL,
        name: class.pool.add_text(name).unwrap(),
        descriptor: class.pool.add_text("Ljava/lang/String;").unwrap(),
        attributes: vec![Attribute {
            name: value,
            body: held.to_be_bytes().to_vec(),
        }],
    };
    class.fields.push(item);
    Entries::from([(ENTRY.to_owned(), class.write().unwrap())])
}

fn fields(result: &Rewritten) -> usize {
    let class = ClassFile::read(result.entries.get(ENTRY).unwrap()).unwrap();
    class.fields.len()
}

#[test]
fn an_added_constant_does_not_change_the_running_classs_shape() {
    let plain = built(&[run("run", &[])]);
    let edited = with_constant(&plain, "ADDED");
    let running = rewrite(&plain, &Entries::new()).entries;
    let expected = fields(&rewrite(&plain, &Entries::new()));

    assert_eq!(fields(&rewrite(&edited, &running)), expected);
    assert_eq!(fields(&rewrite(&edited, &Entries::new())), expected + 1);
}

#[test]
fn a_first_build_keeps_every_method_in_its_class() {
    let edited = built(&[run("run", &["extra"]), helper("extra")]);

    let result = rewrite(&edited, &Entries::new());

    let expected = BTreeSet::from(["extra".to_owned(), "run".to_owned()]);
    assert_eq!(methods(&result), expected);
    assert_eq!(called(&result, "run"), Vec::<String>::new());
}

const ACCESSOR: &str = "access$getCollected$p";

/// A class of the runtime's package, as it runs and as rebuilt with a method it gained: the
/// accessor the compiler writes when a lambda reads a private property.
fn gaining_accessor(name: &str) -> (Entries, Entries) {
    let owner = format!("com/avi12/intellijsvelte/dev/hot/{name}");
    let plain = built_as(&owner, &[run("run", &[])]);
    let edited = built_as(&owner, &[run("run", &[ACCESSOR]), helper(ACCESSOR)]);
    (rewrite(&plain, &Entries::new()).entries, edited)
}

fn is_moved_out(name: &str) -> bool {
    let (running, edited) = gaining_accessor(name);
    let entries = rewrite(&edited, &running).entries;
    entries.keys().any(|entry| entry.contains(GENERATED_MARK))
}

#[test]
fn a_runtime_class_takes_an_added_synthetic_accessor() {
    let (running, edited) = gaining_accessor("Living");

    let found = split(&running, &edited, true);

    assert!(found.held.is_empty(), "{:?}", found.held);
    assert!(found.renewed.is_empty(), "{:?}", found.renewed);
    assert!(is_moved_out("Living"));
}

#[test]
fn what_reaches_a_moved_method_keeps_its_own() {
    for name in ["HotMethod", "HotMethodKt", "Dispatch$picked$1"] {
        assert!(!is_moved_out(name), "{name}");
    }
}
