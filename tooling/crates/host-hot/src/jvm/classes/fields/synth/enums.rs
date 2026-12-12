//! The classes that reach the constants a build added to an enum that runs.

use crate::jvm::classes::fields::bytecode::class_file::Reference;
use crate::jvm::classes::fields::bytecode::instructions::opcodes;
use crate::jvm::classes::fields::names::ENUM_CLASS;
use crate::jvm::classes::fields::synth::{Body, Writer, PUBLIC_STATIC_SYNTHETIC};

fn push_short(body: &mut Body, value: usize) -> Option<()> {
    body.indexed(opcodes::SIPUSH, u16::try_from(value).ok()?);
    Some(())
}

/// `static void join()`, which hands the runtime every added constant of `owner`, each read
/// through its accessor.
pub(in crate::jvm::classes::fields) fn join_class(
    version: u32,
    class_name: &str,
    owner: &str,
    accessors: &[&str],
) -> Option<Vec<u8>> {
    let mut writer = Writer::new(version, class_name)?;
    let mut body = Body::default();
    let class = writer.class.pool.add_class(owner)?;
    body.indexed(opcodes::LDC_W, class);
    push_short(&mut body, accessors.len())?;
    let object = writer.class.pool.add_class("java/lang/Object")?;
    body.indexed(opcodes::ANEWARRAY, object);
    let read = format!("()L{owner};");
    for (i_constant, accessor) in accessors.iter().enumerate() {
        body.push(opcodes::DUP);
        push_short(&mut body, i_constant)?;
        let call = Reference {
            owner: accessor,
            name: "get",
            descriptor: &read,
        };
        writer.invoke(&mut body, opcodes::INVOKESTATIC, call)?;
        body.push(opcodes::AASTORE);
    }
    let join = Reference {
        owner: ENUM_CLASS,
        name: "join",
        descriptor: "(Ljava/lang/Class;[Ljava/lang/Object;)V",
    };
    writer.invoke(&mut body, opcodes::INVOKESTATIC, join)?;
    body.push(opcodes::RETURN);
    writer.method(PUBLIC_STATIC_SYNTHETIC, "join", "()V", body)?;
    writer.class.write()
}

/// What a read of one added constant calls: the constant joins the enum before anyone sees it.
pub(in crate::jvm::classes::fields) fn constant_class(
    version: u32,
    class_name: &str,
    owner: &str,
    join: &str,
    accessor: &str,
) -> Option<Vec<u8>> {
    let mut writer = Writer::new(version, class_name)?;
    let mut body = Body::default();
    let call = Reference {
        owner: join,
        name: "join",
        descriptor: "()V",
    };
    writer.invoke(&mut body, opcodes::INVOKESTATIC, call)?;
    let read = format!("()L{owner};");
    let call = Reference {
        owner: accessor,
        name: "get",
        descriptor: &read,
    };
    writer.invoke(&mut body, opcodes::INVOKESTATIC, call)?;
    body.push(opcodes::ARETURN);
    writer.method(PUBLIC_STATIC_SYNTHETIC, "get", &read, body)?;
    writer.class.write()
}
