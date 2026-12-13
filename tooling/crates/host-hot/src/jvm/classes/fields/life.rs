//! Tells the runtime of every object that is made, so that what a later build gives a constructor
//! reaches the objects that live at the swap. Each constructor that calls `super` gains one call of
//! its class's generated `born`, right after it.

use crate::jvm::classes::fields::bytecode::class_file::{ClassFile, Reference};
use crate::jvm::classes::fields::bytecode::frames;
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes, Code};
use crate::jvm::classes::fields::initial::{after_super, code_of};
use crate::jvm::classes::fields::names;
use crate::jvm::classes::parse::ACC_ENUM;

const ACC_SYNTHETIC: u16 = 0x1000;
/// The superclasses of what the compiler makes for a lambda, a reference or a coroutine.
const COMPILER_PARENTS: [&str; 2] = ["kotlin/jvm/internal/", "kotlin/coroutines/jvm/internal/"];
const RECORD: &str = "java/lang/Record";
/// `aload_0` and an `invokestatic`. A multiple of four, so no switch's padding changes.
const CALL_LENGTH: u16 = 4;
/// The bytes of one entry of each table that names offsets of the code.
const LINE_ENTRY: usize = 4;
const LOCAL_ENTRY: usize = 10;
const TYPE_ANNOTATIONS: [&str; 2] = [
    "RuntimeVisibleTypeAnnotations",
    "RuntimeInvisibleTypeAnnotations",
];

/// Whether the objects of `class` are worth keeping track of. A value (it says when two are equal)
/// and what the compiler makes for a lambda are made in great numbers and wire nothing up.
pub(super) fn is_tracked(class: &ClassFile) -> bool {
    let is_made_up = class.access & (ACC_SYNTHETIC | ACC_ENUM) != 0;
    if is_made_up {
        return false;
    }
    let is_compilers = class.pool.class(class.parent).is_some_and(|parent| {
        parent == RECORD
            || COMPILER_PARENTS
                .iter()
                .any(|prefix| parent.starts_with(prefix))
    });
    let declares = |name: &str, descriptor: &str| {
        class
            .methods
            .iter()
            .any(|method| class.signature(method) == Some((name, descriptor)))
    };
    let is_value = declares("equals", "(Ljava/lang/Object;)Z") && declares("hashCode", "()I");
    !is_compilers && !is_value
}

/// Where the call of `super` ends, in a constructor no jump crosses that point of. One that calls
/// another constructor of its class leaves the report to that one.
fn after_parent(class: &ClassFile, code: &Code) -> Option<usize> {
    let instructions = decode(&code.bytes)?;
    let call = instructions.get(after_super(class, &instructions)?.checked_sub(1)?)?;
    let called = class.pool.reference(call.index()?)?;
    let is_delegating = Some(called.owner) == class.name();
    if is_delegating {
        return None;
    }
    let split = call.end();
    let is_crossed = instructions.iter().any(|instruction| {
        instruction.targets().is_none_or(|targets| {
            targets
                .iter()
                .any(|&target| (instruction.offset < split) != (target < split))
        })
    });
    (!is_crossed).then_some(split)
}

/// Moves each offset at `split` or after, in the entries of a table that starts with its count.
fn shift_table(body: &mut [u8], entry: usize, split: u16, is_ranged: bool) -> Option<()> {
    for found in body.get_mut(2..)?.chunks_exact_mut(entry) {
        let (start, rest) = found.split_first_chunk_mut::<2>()?;
        let from = u16::from_be_bytes(*start);
        let is_after = from >= split;
        if is_after {
            *start = from.checked_add(CALL_LENGTH)?.to_be_bytes();
            continue;
        }
        if !is_ranged {
            continue;
        }
        // A range that spans the call grows by it
        let (length, _) = rest.split_first_chunk_mut::<2>()?;
        let span = u16::from_be_bytes(*length);
        let is_spanning = from.checked_add(span)? > split;
        if is_spanning {
            *length = span.checked_add(CALL_LENGTH)?.to_be_bytes();
        }
    }
    Some(())
}

/// Puts the call of `born` at `split`, and moves whatever names an offset after it.
fn insert(class: &ClassFile, code: &mut Code, split: usize, born: u16) -> Option<()> {
    let [high, low] = born.to_be_bytes();
    let call = [opcodes::ALOAD_0, opcodes::INVOKESTATIC, high, low];
    code.bytes.splice(split..split, call);
    let split = u16::try_from(split).ok()?;
    u16::try_from(code.bytes.len()).ok()?;
    code.max_stack = code.max_stack.checked_add(1)?;
    let moved = |offset: u16, is_moved: bool| {
        if is_moved {
            offset.checked_add(CALL_LENGTH)
        } else {
            Some(offset)
        }
    };
    for handler in &mut code.handlers {
        handler.start = moved(handler.start, handler.start >= split)?;
        handler.end = moved(handler.end, handler.end > split)?;
        handler.target = moved(handler.target, handler.target >= split)?;
    }
    // A type annotation is read by no one at run time, and names offsets in too many ways to move
    code.attributes.retain(|attribute| {
        class
            .pool
            .text(attribute.name)
            .is_none_or(|name| !TYPE_ANNOTATIONS.contains(&name))
    });
    for attribute in &mut code.attributes {
        match class.pool.text(attribute.name)? {
            "StackMapTable" => {
                attribute.body = frames::moved(&attribute.body, split, CALL_LENGTH)?;
            }
            "LineNumberTable" => shift_table(&mut attribute.body, LINE_ENTRY, split, false)?,
            "LocalVariableTable" | "LocalVariableTypeTable" => {
                shift_table(&mut attribute.body, LOCAL_ENTRY, split, true)?;
            }
            _ => {}
        }
    }
    Some(())
}

fn report_birth(class: &mut ClassFile, i_method: usize, owner: &str) -> Option<()> {
    let method = class.methods.get(i_method)?;
    let is_constructor = class.signature(method)?.0 == "<init>";
    if !is_constructor {
        return None;
    }
    let mut code = code_of(class, method)?;
    let split = after_parent(class, &code)?;
    let born = class.pool.add_method(Reference {
        owner: &names::life(owner),
        name: "born",
        descriptor: &format!("(L{owner};)V"),
    })?;
    insert(class, &mut code, split, born)?;
    let body = code.write()?;
    let name = class.pool.add_text("Code")?;
    let method = class.methods.get_mut(i_method)?;
    method
        .attributes
        .iter_mut()
        .find(|found| found.name == name)?
        .body = body;
    Some(())
}

/// Has each constructor of `class` report the object it makes. One that cannot is left as it is:
/// its objects get what a build adds on their first use instead.
pub(super) fn report_births(class: &mut ClassFile, owner: &str) {
    for i_method in 0..class.methods.len() {
        let _ = report_birth(class, i_method, owner);
    }
}
