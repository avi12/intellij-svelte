//! A method's body as a class of its own, which the runtime defines as a hidden nest mate of the
//! class it was written in: `static run(Owner, ..)` over a copy of the owner's pool. A nest mate
//! reaches the owner's private members, but not what it inherits nor `super`, so those go through
//! generated classes that call with the owner's own rights.

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item, Reference};
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes, Code};
use crate::jvm::classes::fields::initial::code_of;
use crate::jvm::classes::fields::methods::index::{Index, Signature};
use crate::jvm::classes::fields::methods::plan::received;
use crate::jvm::classes::fields::methods::replace_call;
use crate::jvm::classes::fields::methods::side::{self, Access};
use crate::jvm::classes::fields::names::GENERATED_MARK;
use crate::jvm::classes::fields::Rewritten;
use crate::jvm::classes::parse::{ACC_PRIVATE, ACC_STATIC};

const PUBLIC_STATIC: u16 = 0x0009;
const SUPER: u16 = 0x0020;
/// The longest text one constant holds.
const CHUNK: usize = 60_000;
const INITIALIZER: &str = "<init>";

/// What an instruction asks of the owner that a nest mate may not do.
fn needed(class: &ClassFile, index: &Index, opcode: u8, used: Reference<'_>) -> Option<Access> {
    let owner = class.name()?;
    let signature: Signature = (used.name.to_owned(), used.descriptor.to_owned());
    let declared = index.classes.get(owner)?;
    let is_own = used.owner == owner;
    let is_inherited_method = is_own && !declared.methods.contains_key(&signature);
    let is_inherited_field = is_own && !declared.fields.contains(&signature);
    let wanted = match opcode {
        opcodes::INVOKESPECIAL if used.name != INITIALIZER => {
            let is_own_private = is_own
                && declared
                    .methods
                    .get(&signature)
                    .is_some_and(|access| access & ACC_PRIVATE != 0);
            (!is_own_private).then_some(Access::Super)?
        }
        opcodes::INVOKEVIRTUAL | opcodes::INVOKEINTERFACE if is_inherited_method => Access::Virtual,
        opcodes::INVOKESTATIC if is_inherited_method => Access::Static,
        opcodes::GETFIELD if is_inherited_field => Access::Get,
        opcodes::PUTFIELD if is_inherited_field => Access::Set,
        opcodes::GETSTATIC if is_inherited_field => Access::GetStatic,
        opcodes::PUTSTATIC if is_inherited_field => Access::SetStatic,
        _ => return None,
    };
    Some(wanted)
}

/// The code as a nest mate may run it.
fn callable(
    class: &mut ClassFile,
    index: &Index,
    code: &Code,
    result: &mut Rewritten,
) -> Option<Vec<u8>> {
    let owner = class.name()?.to_owned();
    let version = class.version;
    let mut bytes = code.bytes.clone();
    for found in decode(&code.bytes)? {
        let span = (found.offset, found.end() - found.offset);
        let Some(used) = found.index().and_then(|index| class.pool.reference(index)) else {
            continue;
        };
        let Some(access) = needed(class, index, found.opcode, used) else {
            // A class calls its own private method with `invokespecial`, which another may only
            // do with `invokevirtual`
            let is_private_call =
                found.opcode == opcodes::INVOKESPECIAL && used.name != INITIALIZER;
            if is_private_call {
                *bytes.get_mut(found.offset)? = opcodes::INVOKEVIRTUAL;
            }
            continue;
        };
        let used = (
            used.owner.to_owned(),
            used.name.to_owned(),
            used.descriptor.to_owned(),
        );
        let bridge = side::bridge(version, &owner, access, &used)?;
        result
            .entries
            .insert(format!("{}.class", bridge.class), bridge.bytes);
        let target = Reference {
            owner: &bridge.class,
            name: side::CALL,
            descriptor: &bridge.descriptor,
        };
        replace_call(class, &mut bytes, span, target)?;
    }
    Some(bytes)
}

/// The body of `signature` of `class`, as the base64 text chunks the runtime is given.
pub(super) fn chunks(
    class: &ClassFile,
    signature: &Signature,
    index: &Index,
    result: &mut Rewritten,
) -> Option<Vec<String>> {
    let owner = class.name()?.to_owned();
    let method = class
        .methods
        .iter()
        .find(|method| class.signature(method) == Some((&signature.0, &signature.1)))?;
    let code = code_of(class, method)?;
    let is_static = method.access & ACC_STATIC != 0;
    let descriptor = if is_static {
        signature.1.clone()
    } else {
        received(&owner, &signature.1)
    };
    encode(class, code, &descriptor, (index, result), &|_, _| Some(()))
}

/// `code` as the text chunks of the nest mate that runs it as `static run` of `descriptor`.
/// `finish` may add to the code, with the pool of the nest mate, once the owner's rights are
/// arranged.
pub(super) fn encode(
    class: &ClassFile,
    mut code: Code,
    descriptor: &str,
    context: (&Index, &mut Rewritten),
    finish: &dyn Fn(&mut ClassFile, &mut Code) -> Option<()>,
) -> Option<Vec<String>> {
    let (index, result) = context;
    let owner = class.name()?.to_owned();
    let mut moved = class.clone();
    code.bytes = callable(&mut moved, index, &code, result)?;
    finish(&mut moved, &mut code)?;
    moved
        .attributes
        .retain(|found| class.pool.text(found.name) == Some("BootstrapMethods"));
    moved.this = moved
        .pool
        .add_class(&format!("{owner}{GENERATED_MARK}body"))?;
    moved.parent = moved.pool.add_class("java/lang/Object")?;
    moved.access = SUPER;
    moved.interfaces.clear();
    moved.fields.clear();
    let attribute = Attribute {
        name: moved.pool.add_text("Code")?,
        body: code.write()?,
    };
    let run = Item {
        access: PUBLIC_STATIC,
        name: moved.pool.add_text("run")?,
        descriptor: moved.pool.add_text(descriptor)?,
        attributes: vec![attribute],
    };
    moved.methods = vec![run];
    let text = STANDARD.encode(moved.write()?);
    let chunks = text
        .as_bytes()
        .chunks(CHUNK)
        .map(|chunk| String::from_utf8_lossy(chunk).into_owned())
        .collect();
    Some(chunks)
}
