//! The rewrite on classes built here, so these need no Java; the host's `HotFieldsTest` loads and
//! redefines compiled ones in a JVM.

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item, Reference};
use crate::jvm::classes::fields::bytecode::frames::{self, Frame, Type};
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes, parameters, Code};
use crate::jvm::classes::fields::*;
use crate::jvm::classes::hold::split;
use crate::jvm::classes::parse::{parse, ACC_PUBLIC};

const OWNER: &str = "p/C";
const ENTRY: &str = "p/C.class";
const PRIVATE: u16 = 0x0002;
const ICONST_0: u8 = 0x03;
const ICONST_1: u8 = 0x04;
const PUBLIC_FINAL_SUPER: u16 = 0x0031;
const JAVA_21: u32 = 65;
/// `iconst_0; ifeq` past the five bytes of the store that follows.
const SKIP_STORE: [u8; 4] = [ICONST_0, opcodes::IFEQ, 0, 8];
/// Where the switch of the test lands, from its own offset.
const DEFAULT_JUMP: i32 = 20;
const CASE_JUMP: i32 = 24;
const FIRST_FRAME: usize = 4;
const SECOND_FRAME: usize = 9;

/// `aload_0` and `invokestatic`.
const BIRTH_CALL: usize = 4;

fn method(class: &mut ClassFile, name: &str, descriptor: &str, bytes: Vec<u8>) {
    let code = Code {
        max_stack: 2,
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
        access: 1,
        name: class.pool.add_text(name).unwrap(),
        descriptor: class.pool.add_text(descriptor).unwrap(),
        attributes: vec![attribute],
    };
    class.methods.push(item);
}

fn indexed(opcode: u8, index: u16) -> Vec<u8> {
    let mut bytes = vec![opcode];
    bytes.extend(index.to_be_bytes());
    bytes
}

/// `class C { private int <name> = 1; ...; int read() { return <first>; } }`
fn built(fields: &[&str], is_conditional: bool) -> Entries {
    let mut class = ClassFile::new(JAVA_21, OWNER, "java/lang/Object").unwrap();
    class.access = PUBLIC_FINAL_SUPER;
    let parent = class
        .pool
        .add_method(Reference {
            owner: "java/lang/Object",
            name: "<init>",
            descriptor: "()V",
        })
        .unwrap();
    let mut constructor = vec![opcodes::ALOAD_0];
    constructor.extend(indexed(opcodes::INVOKESPECIAL, parent));
    let mut read = Vec::new();
    for name in fields {
        let item = Item {
            access: PRIVATE,
            name: class.pool.add_text(name).unwrap(),
            descriptor: class.pool.add_text("I").unwrap(),
            attributes: Vec::new(),
        };
        class.fields.push(item);
        let index = class
            .pool
            .add_field(Reference {
                owner: OWNER,
                name,
                descriptor: "I",
            })
            .unwrap();
        let is_skipped = is_conditional && *name != "first";
        if is_skipped {
            constructor.extend(SKIP_STORE);
        }
        constructor.extend([opcodes::ALOAD_0, ICONST_1]);
        constructor.extend(indexed(opcodes::PUTFIELD, index));
        if read.is_empty() {
            read = vec![opcodes::ALOAD_0];
            read.extend(indexed(opcodes::GETFIELD, index));
            read.push(opcodes::IRETURN);
        }
    }
    constructor.push(opcodes::RETURN);
    method(&mut class, "<init>", "()V", constructor);
    method(&mut class, "read", "()I", read);
    Entries::from([(ENTRY.to_owned(), class.write().unwrap())])
}

fn accessor(name: &str) -> String {
    format!("{}.class", names::accessor(OWNER, name, "I"))
}

fn has_initial_value(entries: &Entries, name: &str) -> bool {
    let class = ClassFile::read(&entries[&accessor(name)]).unwrap();
    class.pool.has_text_starting("yv66vg")
}

#[test]
fn a_rewritten_class_keeps_one_field_and_only_its_constructor_grows() {
    let plain = built(&["first"], false);
    let first = rewrite(&plain, &Entries::new());
    let class = parse(&first.entries[ENTRY]).unwrap();
    let fields: Vec<&str> = class
        .shape
        .members
        .keys()
        .filter(|member| !member.descriptor.starts_with('('))
        .map(|member| member.name.as_str())
        .collect();
    assert_eq!(fields, [STATE_FIELD]);
    let declared = class.declared.unwrap();
    assert_eq!(declared.len(), 1);
    assert!(!declared[0].1);
    let lengths = |entries: &Entries| -> Vec<usize> {
        let class = ClassFile::read(&entries[ENTRY]).unwrap();
        class
            .methods
            .iter()
            .map(|found| initial::code_of(&class, found).unwrap().bytes.len())
            .collect()
    };
    let [constructor, read] = lengths(&plain)[..] else {
        panic!("a constructor and a method");
    };
    // The call that reports the object, which no jump of this constructor crosses
    assert_eq!(lengths(&first.entries), [constructor + BIRTH_CALL, read]);
    assert!(!has_initial_value(&first.entries, "first"));
}

#[test]
fn only_a_field_the_running_objects_lack_gets_a_first_value() {
    let first = rewrite(&built(&["first"], false), &Entries::new());
    let second = rewrite(&built(&["first", "second"], false), &first.entries);
    assert!(second.blocked.is_empty());
    assert!(!has_initial_value(&second.entries, "first"));
    assert!(has_initial_value(&second.entries, "second"));
    let shape = |entries: &Entries| parse(&entries[ENTRY]).unwrap().shape;
    assert_eq!(shape(&second.entries), shape(&first.entries));
    // It stays late for as long as the run lasts
    let third = rewrite(&built(&["first", "second"], false), &second.entries);
    assert!(has_initial_value(&third.entries, "second"));
}

#[test]
fn an_added_field_is_swapped_in_and_not_held() {
    let first = rewrite(&built(&["first"], false), &Entries::new());
    let found = split(&first.entries, &built(&["first", "second"], false), true);
    assert!(found.held.is_empty(), "{:?}", found.held);
    assert!(found.renewed.is_empty());
    assert!(found.merged.contains_key(&accessor("second")));
}

#[test]
fn a_value_that_cannot_be_moved_holds_the_class_and_says_why() {
    let first = rewrite(&built(&["first"], false), &Entries::new());
    let found = split(&first.entries, &built(&["first", "second"], true), true);
    let why = &found.held["p.C"];
    assert!(
        why.starts_with("adds field second, which is set in a branch"),
        "{why}"
    );
    assert!(!found.merged.contains_key(&accessor("second")));
}

/// `class C { private <descriptor> value; C(<descriptor> value) { this.value = value; } }`, or with
/// `from_parameter` false, `C() { this.value = null; }`.
fn valued(descriptor: &str, is_from_parameter: bool) -> Entries {
    let mut class = ClassFile::new(JAVA_21, OWNER, "java/lang/Object").unwrap();
    class.access = PUBLIC_FINAL_SUPER;
    let parent = class
        .pool
        .add_method(Reference {
            owner: "java/lang/Object",
            name: "<init>",
            descriptor: "()V",
        })
        .unwrap();
    let item = Item {
        access: PRIVATE,
        name: class.pool.add_text("value").unwrap(),
        descriptor: class.pool.add_text(descriptor).unwrap(),
        attributes: Vec::new(),
    };
    class.fields.push(item);
    let field = class
        .pool
        .add_field(Reference {
            owner: OWNER,
            name: "value",
            descriptor,
        })
        .unwrap();
    let mut constructor = vec![opcodes::ALOAD_0];
    constructor.extend(indexed(opcodes::INVOKESPECIAL, parent));
    let loaded = if is_from_parameter {
        opcodes::ALOAD_1
    } else {
        opcodes::ACONST_NULL
    };
    constructor.extend([opcodes::ALOAD_0, loaded]);
    constructor.extend(indexed(opcodes::PUTFIELD, field));
    constructor.push(opcodes::RETURN);
    let signature = if is_from_parameter {
        format!("({descriptor})V")
    } else {
        "()V".to_owned()
    };
    method(&mut class, "<init>", &signature, constructor);
    class.methods.last_mut().unwrap().access = 1;
    Entries::from([(ENTRY.to_owned(), class.write().unwrap())])
}

const OBJECT: &str = "Ljava/lang/Object;";
const TEXT: &str = "Ljava/lang/String;";

#[test]
fn a_retyped_field_that_a_constructor_parameter_gives_holds_the_class() {
    let first = rewrite(&valued(OBJECT, true), &Entries::new());
    let found = split(&first.entries, &valued(TEXT, true), true);
    let why = &found.held["p.C"];
    assert!(
        why.starts_with("adds field value, which needs the constructor parameter"),
        "{why}"
    );
    assert!(found.notes.is_empty(), "{:?}", found.notes);
}

#[test]
fn a_retyped_field_with_a_replayable_initializer_still_applies() {
    let first = rewrite(&valued(OBJECT, false), &Entries::new());
    let found = split(&first.entries, &valued(TEXT, false), true);
    assert!(found.held.is_empty(), "{:?}", found.held);
}

#[test]
fn a_class_running_as_built_stays_as_built() {
    let plain = built(&["first"], false);
    let next = built(&["first", "second"], false);
    assert_eq!(rewrite(&next, &plain).entries, next);
}

#[test]
fn a_descriptor_gives_its_parameters() {
    let found = parameters("(I[JLp/C;[[Lp/D;)V").unwrap();
    assert_eq!(found.0, ["I", "[J", "Lp/C;", "[[Lp/D;"]);
    assert_eq!(found.1, "V");
}

#[test]
fn a_switch_is_as_long_as_its_padding_and_cases() {
    // `nop`, then a `tableswitch` of one case padded to the fourth byte
    let mut bytes = vec![0, opcodes::TABLESWITCH, 0, 0];
    for value in [DEFAULT_JUMP, 0, 0, CASE_JUMP] {
        bytes.extend(value.to_be_bytes());
    }
    let found = decode(&bytes).unwrap();
    assert_eq!(found.len(), 2);
    assert_eq!(found[1].targets().unwrap(), [21, 25]);
}

#[test]
fn written_frames_are_read_back() {
    let wanted = [
        Frame {
            offset: FIRST_FRAME,
            locals: vec![Type::Object(1), Type::Wide(4)],
            stack: vec![Type::Uninitialized(2)],
        },
        Frame {
            offset: SECOND_FRAME,
            locals: vec![Type::Top],
            stack: Vec::new(),
        },
    ];
    let start = frames::initial("()V", &|_| None).unwrap();
    let found = frames::read(&frames::write(&wanted).unwrap(), &start).unwrap();
    let flat = |list: &[Frame]| -> Vec<(usize, Vec<Type>, Vec<Type>)> {
        list.iter()
            .map(|frame| (frame.offset, frame.locals.clone(), frame.stack.clone()))
            .collect()
    };
    assert_eq!(flat(&found), flat(&wanted));
}

#[test]
fn the_object_a_new_made_is_null_in_every_frame_that_holds_it() {
    let wanted = [
        Frame {
            offset: FIRST_FRAME,
            locals: vec![Type::Object(1)],
            stack: vec![
                Type::Uninitialized(2),
                Type::Uninitialized(2),
                Type::Uninitialized(9),
            ],
        },
        Frame {
            offset: SECOND_FRAME,
            locals: vec![Type::Top],
            stack: Vec::new(),
        },
    ];
    let table = frames::write(&wanted).unwrap();
    let nulled = frames::nulled(&table, &[2]).unwrap();
    let start = frames::initial("()V", &|_| None).unwrap();
    let found = frames::read(&nulled, &start).unwrap();
    assert_eq!(
        found[0].stack,
        [Type::Simple(5), Type::Simple(5), Type::Uninitialized(9)]
    );
    assert_eq!(found[1].offset, SECOND_FRAME);
    assert_eq!(frames::nulled(&table, &[]).unwrap(), table);
}

const PRIVATE_STATIC: u16 = 0x000a;

/// `class C { private static int <name> = 1; ...; static int read() { return <first>; } }`
fn built_statics(fields: &[&str]) -> Entries {
    let mut class = ClassFile::new(JAVA_21, OWNER, "java/lang/Object").unwrap();
    class.access = PUBLIC_FINAL_SUPER;
    let mut initializer = Vec::new();
    let mut read = Vec::new();
    for name in fields {
        let item = Item {
            access: PRIVATE_STATIC,
            name: class.pool.add_text(name).unwrap(),
            descriptor: class.pool.add_text("I").unwrap(),
            attributes: Vec::new(),
        };
        class.fields.push(item);
        let index = class
            .pool
            .add_field(Reference {
                owner: OWNER,
                name,
                descriptor: "I",
            })
            .unwrap();
        initializer.push(ICONST_1);
        initializer.extend(indexed(opcodes::PUTSTATIC, index));
        if read.is_empty() {
            read.extend(indexed(opcodes::GETSTATIC, index));
            read.push(opcodes::IRETURN);
        }
    }
    initializer.push(opcodes::RETURN);
    method(&mut class, "<clinit>", "()V", initializer);
    method(&mut class, "read", "()I", read);
    Entries::from([(ENTRY.to_owned(), class.write().unwrap())])
}

/// What an older rewrite ran: it moved the instance fields (listing none here) and kept the
/// private static field in its class.
fn running_of_an_older_rewrite() -> Entries {
    let mut class = ClassFile::read(&built_statics(&["first"])[ENTRY]).unwrap();
    let state = Item {
        access: ACC_PUBLIC,
        name: class.pool.add_text(STATE_FIELD).unwrap(),
        descriptor: class
            .pool
            .add_text("Lcom/avi12/intellijsvelte/dev/hot/HotState;")
            .unwrap(),
        attributes: Vec::new(),
    };
    class.fields.push(state);
    class.attributes.push(Attribute {
        name: class.pool.add_text(FIELDS_ATTRIBUTE).unwrap(),
        body: vec![0, 0],
    });
    Entries::from([(ENTRY.to_owned(), class.write().unwrap())])
}

#[test]
fn a_static_field_that_an_older_rewrite_left_in_its_class_stays_there() {
    let running = running_of_an_older_rewrite();

    let result = rewrite(&built_statics(&["first"]), &running);

    assert!(result.blocked.is_empty(), "{:?}", result.blocked);
    assert!(!result.entries.contains_key(&accessor("first")));
    let class = parse(&result.entries[ENTRY]).unwrap();
    assert!(class
        .shape
        .members
        .keys()
        .any(|member| member.name == "first"));
}

#[test]
fn a_private_static_field_leaves_its_class_and_a_later_one_gets_a_first_value() {
    let first = rewrite(&built_statics(&["first"]), &Entries::new());
    let class = parse(&first.entries[ENTRY]).unwrap();
    let fields: Vec<&str> = class
        .shape
        .members
        .keys()
        .filter(|member| !member.descriptor.starts_with('('))
        .map(|member| member.name.as_str())
        .collect();
    assert_eq!(fields, [STATE_FIELD]);
    let read = ClassFile::read(&first.entries[ENTRY]).unwrap();
    let uses: Vec<u8> = read
        .methods
        .iter()
        .filter_map(|found| initial::code_of(&read, found))
        .flat_map(|code| {
            let found = decode(&code.bytes).unwrap_or_default();
            found
                .into_iter()
                .map(|each| each.opcode)
                .collect::<Vec<_>>()
        })
        .collect();
    assert!(!uses.contains(&opcodes::GETSTATIC) && !uses.contains(&opcodes::PUTSTATIC));
    let accessor_class = ClassFile::read(&first.entries[&accessor("first")]).unwrap();
    let signatures: Vec<(&str, &str)> = accessor_class
        .methods
        .iter()
        .filter_map(|found| accessor_class.signature(found))
        .collect();
    assert!(signatures.contains(&("get", "()I")), "{signatures:?}");
    assert!(signatures.contains(&("set", "(I)V")), "{signatures:?}");
    assert!(!has_initial_value(&first.entries, "first"));

    let second = rewrite(&built_statics(&["first", "second"]), &first.entries);
    assert!(second.blocked.is_empty(), "{:?}", second.blocked);
    assert!(has_initial_value(&second.entries, "second"));
    assert!(!has_initial_value(&second.entries, "first"));
    let shape = |entries: &Entries| parse(&entries[ENTRY]).unwrap().shape;
    assert_eq!(shape(&second.entries), shape(&first.entries));
}

#[test]
fn a_constructor_that_runs_before_an_object_has_no_use_for_the_first_local() {
    let wanted = [Frame {
        offset: FIRST_FRAME,
        locals: vec![Type::Simple(6), Type::Simple(1)],
        stack: Vec::new(),
    }];
    let table = frames::write(&wanted).unwrap();
    let start = frames::initial("(I)V", &|_| None).unwrap();
    let found = frames::read(&frames::unstarted(&table).unwrap(), &start).unwrap();
    assert_eq!(found[0].locals, [Type::Top, Type::Simple(1)]);
}

/// `entries` with its one field `value` carrying an invisible annotation of that type.
fn annotated(entries: &Entries, annotation: &str) -> Entries {
    let mut class = ClassFile::read(&entries[ENTRY]).unwrap();
    let name = class.pool.add_text("RuntimeInvisibleAnnotations").unwrap();
    let kind = class.pool.add_text(annotation).unwrap();
    let mut body = 1_u16.to_be_bytes().to_vec();
    body.extend(kind.to_be_bytes());
    body.extend(0_u16.to_be_bytes());
    class.fields[0].attributes.push(Attribute { name, body });
    Entries::from([(ENTRY.to_owned(), class.write().unwrap())])
}

const NULLABLE_TYPE: &str = "Lorg/jetbrains/annotations/Nullable;";
const NOT_NULL_TYPE: &str = "Lorg/jetbrains/annotations/NotNull;";

#[test]
fn a_nullable_field_a_constructor_parameter_gives_starts_null_on_living_objects() {
    let first = rewrite(&valued(OBJECT, true), &Entries::new());
    let next = annotated(&valued(TEXT, true), NULLABLE_TYPE);
    let found = split(&first.entries, &next, true);
    assert!(found.held.is_empty(), "{:?}", found.held);
    assert!(
        found.notes.iter().any(|note| note.contains("null or zero")),
        "{:?}",
        found.notes
    );
}

#[test]
fn a_primitive_field_a_constructor_parameter_gives_starts_zero_on_living_objects() {
    let first = rewrite(&valued(OBJECT, true), &Entries::new());
    let found = split(&first.entries, &valued("I", true), true);
    assert!(found.held.is_empty(), "{:?}", found.held);
}

#[test]
fn a_not_null_field_a_constructor_parameter_gives_still_holds_the_class() {
    let first = rewrite(&valued(OBJECT, true), &Entries::new());
    let next = annotated(&valued(TEXT, true), NOT_NULL_TYPE);
    let found = split(&first.entries, &next, true);
    assert!(found.held["p.C"].starts_with("adds field value, which needs"));
}
