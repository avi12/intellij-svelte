//! The classes of the statements a constructor gained: one for each statement, which runs it, and
//! one for the class, which asks each to bring an object up to date. Neither branches.

use crate::jvm::classes::fields::bytecode::class_file::Reference;
use crate::jvm::classes::fields::bytecode::instructions::opcodes;
use crate::jvm::classes::fields::names::{GROUPS_CLASS, SLOT_DESCRIPTOR};
use crate::jvm::classes::fields::synth::{Body, Field, Writer, PUBLIC_STATIC_SYNTHETIC};

const LOOKUP_DESCRIPTOR: &str = "Ljava/lang/invoke/MethodHandles$Lookup;";
/// The local the check keeps what `begin` answered in.
const KNOWN_LOCAL: u8 = 1;

/// Pushes what every call into the runtime takes after the object: the slot and the statement.
fn runtime_arguments(writer: &mut Writer, body: &mut Body, payload: &str) -> Option<()> {
    writer.slot(body, opcodes::GETSTATIC)?;
    let text = writer.class.pool.add_string(payload)?;
    body.indexed(opcodes::LDC_W, text);
    Some(())
}

fn lookup(writer: &mut Writer, body: &mut Body) -> Option<()> {
    let lookup = Reference {
        owner: "java/lang/invoke/MethodHandles",
        name: "lookup",
        descriptor: &format!("(){LOOKUP_DESCRIPTOR}"),
    };
    writer.invoke(body, opcodes::INVOKESTATIC, lookup)?;
    Some(())
}

/// The class that runs one statement: \`force\` where an object is made, \`settle\` where one that
/// lived is found without it.
pub(in crate::jvm::classes::fields) fn group_class(
    version: u32,
    class_name: &str,
    owner: &str,
    payload: &str,
) -> Option<Vec<u8>> {
    let mut writer = Writer::new(version, class_name)?;
    let field = Field {
        owner,
        name: "$$g",
        descriptor: "Z",
        is_static: false,
        initial: None,
        hook: None,
    };
    writer.holder(&field)?;
    let object = format!("(L{owner};)V");
    let mut force = Body::default();
    force.push(opcodes::ALOAD_0);
    runtime_arguments(&mut writer, &mut force, payload)?;
    lookup(&mut writer, &mut force)?;
    let forced =
        format!("(Ljava/lang/Object;{SLOT_DESCRIPTOR}Ljava/lang/String;{LOOKUP_DESCRIPTOR})V");
    let call = Reference {
        owner: GROUPS_CLASS,
        name: "force",
        descriptor: &forced,
    };
    writer.invoke(&mut force, opcodes::INVOKESTATIC, call)?;
    force.push(opcodes::RETURN);
    writer.method(PUBLIC_STATIC_SYNTHETIC, "force", &object, force)?;
    let mut settle = Body::default();
    settle.push(opcodes::ALOAD_0);
    runtime_arguments(&mut writer, &mut settle, payload)?;
    settle.push(opcodes::ILOAD_1);
    lookup(&mut writer, &mut settle)?;
    let settled =
        format!("(Ljava/lang/Object;{SLOT_DESCRIPTOR}Ljava/lang/String;I{LOOKUP_DESCRIPTOR})V");
    let call = Reference {
        owner: GROUPS_CLASS,
        name: "settle",
        descriptor: &settled,
    };
    writer.invoke(&mut settle, opcodes::INVOKESTATIC, call)?;
    settle.push(opcodes::RETURN);
    let signature = format!("(L{owner};I)V");
    writer.method(PUBLIC_STATIC_SYNTHETIC, "settle", &signature, settle)?;
    writer.class.write()
}

/// The class a field's use asks before it reads or writes: it brings an object up to date with each
/// group, in the order the statements run.
pub(in crate::jvm::classes::fields) fn check_class(
    version: u32,
    class_name: &str,
    owner: &str,
    groups: &[String],
) -> Option<Vec<u8>> {
    let mut writer = Writer::new(version, class_name)?;
    let mut body = Body::default();
    body.push(opcodes::ALOAD_0);
    let class = writer.class.pool.add_class(owner)?;
    body.indexed(opcodes::LDC_W, class);
    let begin = Reference {
        owner: GROUPS_CLASS,
        name: "begin",
        descriptor: "(Ljava/lang/Object;Ljava/lang/Class;)I",
    };
    writer.invoke(&mut body, opcodes::INVOKESTATIC, begin)?;
    body.push(opcodes::ISTORE);
    body.push(KNOWN_LOCAL);
    let settle = format!("(L{owner};I)V");
    for group in groups {
        body.push(opcodes::ALOAD_0);
        body.push(opcodes::ILOAD_1);
        let call = Reference {
            owner: group,
            name: "settle",
            descriptor: &settle,
        };
        writer.invoke(&mut body, opcodes::INVOKESTATIC, call)?;
    }
    body.push(opcodes::RETURN);
    let signature = format!("(L{owner};)V");
    writer.method(PUBLIC_STATIC_SYNTHETIC, "check", &signature, body)?;
    writer.class.write()
}
