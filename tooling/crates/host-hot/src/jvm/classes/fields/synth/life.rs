//! The class a tracked class's objects are born and woken through. It keeps its shape from build to
//! build: only what its methods call changes.

use crate::jvm::classes::fields::bytecode::class_file::Reference;
use crate::jvm::classes::fields::bytecode::instructions::opcodes;
use crate::jvm::classes::fields::names::{INSTANCES_CLASS, SLOT_CLASS, SLOT_DESCRIPTOR};
use crate::jvm::classes::fields::synth::{Body, Writer, PUBLIC_STATIC_SYNTHETIC};

/// A field the objects that live may lack, which has a statement that gives it its first value.
pub(in crate::jvm::classes::fields) struct LateField {
    pub(in crate::jvm::classes::fields) accessor: String,
    pub(in crate::jvm::classes::fields) descriptor: String,
    pub(in crate::jvm::classes::fields) is_static: bool,
}

/// What a class's objects have to be brought up to date with.
pub(in crate::jvm::classes::fields) struct Life<'a> {
    pub(in crate::jvm::classes::fields) owner: &'a str,
    /// The class that runs the statements the constructors gained, if they gained any.
    pub(in crate::jvm::classes::fields) check: Option<&'a str>,
    pub(in crate::jvm::classes::fields) late: &'a [LateField],
}

impl Life<'_> {
    /// Whether an object that lives may lack something the build gives a new one.
    pub(in crate::jvm::classes::fields) fn is_behind(&self) -> bool {
        self.check.is_some() || !self.late.is_empty()
    }

    fn fields(&self, is_static: bool) -> impl Iterator<Item = &LateField> {
        self.late
            .iter()
            .filter(move |field| field.is_static == is_static)
    }
}

fn check(writer: &mut Writer, body: &mut Body, life: &Life<'_>) -> Option<()> {
    let Some(check) = life.check else {
        return Some(());
    };
    body.push(opcodes::ALOAD_0);
    let call = Reference {
        owner: check,
        name: "check",
        descriptor: &format!("(L{};)V", life.owner),
    };
    writer.invoke(body, opcodes::INVOKESTATIC, call)
}

/// Reads a field and drops the value, which gives the field its first one if it has none.
fn read(writer: &mut Writer, body: &mut Body, owner: &str, field: &LateField) -> Option<()> {
    let receiver = if field.is_static {
        String::new()
    } else {
        body.push(opcodes::ALOAD_0);
        format!("L{owner};")
    };
    let call = Reference {
        owner: &field.accessor,
        name: "get",
        descriptor: &format!("({receiver}){}", field.descriptor),
    };
    writer.invoke(body, opcodes::INVOKESTATIC, call)?;
    let is_wide = matches!(field.descriptor.as_str(), "J" | "D");
    body.push(if is_wide { opcodes::POP2 } else { opcodes::POP });
    Some(())
}

/// A new object runs every statement and gives every field its value in its constructor, so `born`
/// marks the statements as run and fills each late field with its default: a wake then finds
/// nothing to do, even one that comes while the constructor still runs.
fn born(writer: &mut Writer, life: &Life<'_>) -> Option<Body> {
    let mut body = Body::default();
    check(writer, &mut body, life)?;
    for field in life.fields(false) {
        let slot = writer.class.pool.add_field(Reference {
            owner: &field.accessor,
            name: "SLOT",
            descriptor: SLOT_DESCRIPTOR,
        })?;
        body.indexed(opcodes::GETSTATIC, slot);
        body.push(opcodes::ALOAD_0);
        body.push(opcodes::ACONST_NULL);
        let set = Reference {
            owner: SLOT_CLASS,
            name: "set",
            descriptor: "(Ljava/lang/Object;Ljava/lang/Object;)V",
        };
        writer.invoke(&mut body, opcodes::INVOKEVIRTUAL, set)?;
    }
    body.push(opcodes::ALOAD_0);
    let class = writer.class.pool.add_class(life.owner)?;
    body.indexed(opcodes::LDC_W, class);
    let report = Reference {
        owner: INSTANCES_CLASS,
        name: "born",
        descriptor: "(Ljava/lang/Object;Ljava/lang/Class;)V",
    };
    writer.invoke(&mut body, opcodes::INVOKESTATIC, report)?;
    body.push(opcodes::RETURN);
    Some(body)
}

pub(in crate::jvm::classes::fields) fn life_class(
    version: u32,
    class_name: &str,
    life: &Life<'_>,
) -> Option<Vec<u8>> {
    let mut writer = Writer::new(version, class_name)?;
    let taken = format!("(L{};)V", life.owner);
    let body = born(&mut writer, life)?;
    writer.method(PUBLIC_STATIC_SYNTHETIC, "born", &taken, body)?;
    let mut wake = Body::default();
    check(&mut writer, &mut wake, life)?;
    for field in life.fields(false) {
        read(&mut writer, &mut wake, life.owner, field)?;
    }
    wake.push(opcodes::RETURN);
    writer.method(PUBLIC_STATIC_SYNTHETIC, "wake", &taken, wake)?;
    let mut statics = Body::default();
    for field in life.fields(true) {
        read(&mut writer, &mut statics, life.owner, field)?;
    }
    statics.push(opcodes::RETURN);
    writer.method(PUBLIC_STATIC_SYNTHETIC, "wakeStatics", "()V", statics)?;
    writer.class.write()
}
