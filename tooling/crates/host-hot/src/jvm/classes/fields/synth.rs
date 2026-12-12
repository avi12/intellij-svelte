//! Writes the small classes the rewritten code calls. None of their methods branches, so none
//! needs a stack map.

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item, Reference};
use crate::jvm::classes::fields::bytecode::instructions::{opcodes, Code};
use crate::jvm::classes::fields::names::{SLOT_CLASS, SLOT_DESCRIPTOR};

mod enums;
mod groups;
mod life;

pub(super) use enums::{constant_class, join_class};
pub(super) use groups::{check_class, group_class};
pub(super) use life::{life_class, LateField, Life};

const PUBLIC_SYNTHETIC: u16 = 0x1001;
const PUBLIC_STATIC_SYNTHETIC: u16 = 0x1009;
const STATIC_FINAL_SYNTHETIC: u16 = 0x1018;
const STATIC: u16 = 0x0008;
const SUPER: u16 = 0x0020;
const SLOT_FIELD: &str = "SLOT";
/// Enough for every method written here.
const MAX_STACK: u16 = 8;
const MAX_LOCALS: u16 = 3;

fn object_name(descriptor: &str) -> &str {
    descriptor
        .strip_prefix('L')
        .and_then(|found| found.strip_suffix(';'))
        .unwrap_or(descriptor)
}

struct Writer {
    class: ClassFile,
}

/// The instructions of one method, as they are added.
#[derive(Default)]
struct Body(Vec<u8>);

impl Body {
    fn push(&mut self, opcode: u8) {
        self.0.push(opcode);
    }

    fn indexed(&mut self, opcode: u8, index: u16) {
        self.0.push(opcode);
        self.0.extend(index.to_be_bytes());
    }
}

impl Writer {
    fn new(version: u32, name: &str) -> Option<Self> {
        let mut class = ClassFile::new(version, name, "java/lang/Object")?;
        class.access = PUBLIC_SYNTHETIC | SUPER;
        Some(Self { class })
    }

    fn invoke(&mut self, body: &mut Body, opcode: u8, wanted: Reference<'_>) -> Option<()> {
        let index = self.class.pool.add_method(wanted)?;
        body.indexed(opcode, index);
        Some(())
    }

    fn slot(&mut self, body: &mut Body, opcode: u8) -> Option<()> {
        let name = self.class.name()?.to_owned();
        let index = self.class.pool.add_field(Reference {
            owner: &name,
            name: SLOT_FIELD,
            descriptor: SLOT_DESCRIPTOR,
        })?;
        body.indexed(opcode, index);
        Some(())
    }

    fn method(&mut self, access: u16, name: &str, descriptor: &str, body: Body) -> Option<()> {
        let code = Code {
            max_stack: MAX_STACK,
            max_locals: MAX_LOCALS,
            bytes: body.0,
            handlers: Vec::new(),
            attributes: Vec::new(),
        };
        let attribute = Attribute {
            name: self.class.pool.add_text("Code")?,
            body: code.write()?,
        };
        let item = Item {
            access,
            name: self.class.pool.add_text(name)?,
            descriptor: self.class.pool.add_text(descriptor)?,
            attributes: vec![attribute],
        };
        self.class.methods.push(item);
        Some(())
    }

    /// The field holding the slot, made when the class is.
    fn holder(&mut self, field: &Field<'_>) -> Option<()> {
        let item = Item {
            access: STATIC_FINAL_SYNTHETIC,
            name: self.class.pool.add_text(SLOT_FIELD)?,
            descriptor: self.class.pool.add_text(SLOT_DESCRIPTOR)?,
            attributes: Vec::new(),
        };
        self.class.fields.push(item);
        let mut body = Body::default();
        let slot = self.class.pool.add_class(SLOT_CLASS)?;
        body.indexed(opcodes::NEW, slot);
        body.push(opcodes::DUP);
        let lookup = Reference {
            owner: "java/lang/invoke/MethodHandles",
            name: "lookup",
            descriptor: "()Ljava/lang/invoke/MethodHandles$Lookup;",
        };
        self.invoke(&mut body, opcodes::INVOKESTATIC, lookup)?;
        let owner = self.class.pool.add_class(field.owner)?;
        body.indexed(opcodes::LDC_W, owner);
        let is_reference = field.descriptor.starts_with(['L', '[']);
        let token = if is_reference {
            object_name(field.descriptor)
        } else {
            "java/lang/Object"
        };
        let token = self.class.pool.add_class(token)?;
        body.indexed(opcodes::LDC_W, token);
        let label = format!("{}:{}", field.name, field.descriptor);
        let label = self.class.pool.add_string(&label)?;
        body.indexed(opcodes::LDC_W, label);
        let constructor = Reference {
            owner: SLOT_CLASS,
            name: "<init>",
            descriptor:
                "(Ljava/lang/invoke/MethodHandles$Lookup;Ljava/lang/Class;Ljava/lang/Class;Ljava/lang/String;)V",
        };
        self.invoke(&mut body, opcodes::INVOKESPECIAL, constructor)?;
        self.slot(&mut body, opcodes::PUTSTATIC)?;
        body.push(opcodes::RETURN);
        self.method(STATIC, "<clinit>", "()V", body)
    }

    /// From the bits the slot holds to the primitive, or back.
    fn convert(&mut self, body: &mut Body, descriptor: &str, is_to_bits: bool) -> Option<()> {
        let (owner, name, taken) = match (descriptor, is_to_bits) {
            ("J", _) => return Some(()),
            ("F", true) => ("java/lang/Float", "floatToRawIntBits", "(F)I"),
            ("F", false) => ("java/lang/Float", "intBitsToFloat", "(I)F"),
            ("D", true) => ("java/lang/Double", "doubleToRawLongBits", "(D)J"),
            ("D", false) => ("java/lang/Double", "longBitsToDouble", "(J)D"),
            (_, true) => {
                body.push(opcodes::I2L);
                return Some(());
            }
            (_, false) => {
                body.push(opcodes::L2I);
                return Some(());
            }
        };
        let call = Reference {
            owner,
            name,
            descriptor: taken,
        };
        let is_float = descriptor == "F";
        let is_float_read = is_float && !is_to_bits;
        if is_float_read {
            body.push(opcodes::L2I);
        }
        self.invoke(body, opcodes::INVOKESTATIC, call)?;
        let is_float_write = is_float && is_to_bits;
        if is_float_write {
            body.push(opcodes::I2L);
        }
        Some(())
    }

    /// The first parameter of an accessor: the object, or nothing for a static field.
    fn receiver(field: &Field<'_>) -> String {
        if field.is_static {
            String::new()
        } else {
            format!("L{};", field.owner)
        }
    }

    /// What the slot keeps the field's state on: the object, or the class of a static field.
    fn target(&mut self, body: &mut Body, field: &Field<'_>) -> Option<()> {
        if field.is_static {
            let owner = self.class.pool.add_class(field.owner)?;
            body.indexed(opcodes::LDC_W, owner);
        } else {
            body.push(opcodes::ALOAD_0);
        }
        Some(())
    }

    /// The call that first brings the object up to date, for a field an object has.
    fn hooked(&mut self, field: &Field<'_>) -> Option<Body> {
        let mut body = Body::default();
        let Some(hook) = field.hook.filter(|_| !field.is_static) else {
            return Some(body);
        };
        body.push(opcodes::ALOAD_0);
        let wanted = format!("(L{};)V", field.owner);
        let call = Reference {
            owner: hook,
            name: "check",
            descriptor: &wanted,
        };
        self.invoke(&mut body, opcodes::INVOKESTATIC, call)?;
        Some(body)
    }

    fn getter(&mut self, field: &Field<'_>) -> Option<()> {
        let descriptor = field.descriptor;
        let mut body = self.hooked(field)?;
        self.slot(&mut body, opcodes::GETSTATIC)?;
        self.target(&mut body, field)?;
        match field.initial {
            Some(payload) => {
                let payload = self.class.pool.add_string(payload)?;
                body.indexed(opcodes::LDC_W, payload);
            }
            None => body.push(opcodes::ACONST_NULL),
        }
        let is_reference = descriptor.starts_with(['L', '[']);
        let (name, returned) = if is_reference {
            ("get", "Ljava/lang/Object;")
        } else {
            ("getBits", "J")
        };
        let taken = format!("(Ljava/lang/Object;Ljava/lang/String;){returned}");
        let call = Reference {
            owner: SLOT_CLASS,
            name,
            descriptor: &taken,
        };
        self.invoke(&mut body, opcodes::INVOKEVIRTUAL, call)?;
        if is_reference {
            let target = self.class.pool.add_class(object_name(descriptor))?;
            body.indexed(opcodes::CHECKCAST, target);
            body.push(opcodes::ARETURN);
        } else {
            self.convert(&mut body, descriptor, false)?;
            body.push(match descriptor {
                "J" => opcodes::LRETURN,
                "F" => opcodes::FRETURN,
                "D" => opcodes::DRETURN,
                _ => opcodes::IRETURN,
            });
        }
        let signature = format!("({}){descriptor}", Self::receiver(field));
        self.method(PUBLIC_STATIC_SYNTHETIC, "get", &signature, body)
    }

    fn setter(&mut self, field: &Field<'_>) -> Option<()> {
        let descriptor = field.descriptor;
        let mut body = self.hooked(field)?;
        self.slot(&mut body, opcodes::GETSTATIC)?;
        self.target(&mut body, field)?;
        let is_reference = descriptor.starts_with(['L', '[']);
        // The load of the value, which is local 1 after the object and local 0 where there is none
        let loads = if field.is_static {
            [
                opcodes::ILOAD_0,
                opcodes::LLOAD_0,
                opcodes::FLOAD_0,
                opcodes::DLOAD_0,
                opcodes::ALOAD_0,
            ]
        } else {
            [
                opcodes::ILOAD_1,
                opcodes::LLOAD_1,
                opcodes::FLOAD_1,
                opcodes::DLOAD_1,
                opcodes::ALOAD_1,
            ]
        };
        let [int, long, float, double, object] = loads;
        body.push(match descriptor {
            "J" => long,
            "F" => float,
            "D" => double,
            _ if is_reference => object,
            _ => int,
        });
        let (name, taken) = if is_reference {
            ("set", "(Ljava/lang/Object;Ljava/lang/Object;)V")
        } else {
            self.convert(&mut body, descriptor, true)?;
            ("setBits", "(Ljava/lang/Object;J)V")
        };
        let call = Reference {
            owner: SLOT_CLASS,
            name,
            descriptor: taken,
        };
        self.invoke(&mut body, opcodes::INVOKEVIRTUAL, call)?;
        body.push(opcodes::RETURN);
        let signature = format!("({}{descriptor})V", Self::receiver(field));
        self.method(PUBLIC_STATIC_SYNTHETIC, "set", &signature, body)
    }
}

/// One field of `owner`, as the class that reads and writes it.
pub(super) struct Field<'a> {
    pub(super) owner: &'a str,
    pub(super) name: &'a str,
    pub(super) descriptor: &'a str,
    /// Whether the value is the class's, which no object holds.
    pub(super) is_static: bool,
    /// What makes the value of an object that was made before the field was there.
    pub(super) initial: Option<&'a str>,
    /// The class that brings an object up to date with the statements its constructor gained, which
    /// each use of an object's field asks first.
    pub(super) hook: Option<&'a str>,
}

pub(super) fn accessor_class(version: u32, class_name: &str, field: &Field<'_>) -> Option<Vec<u8>> {
    let mut writer = Writer::new(version, class_name)?;
    writer.holder(field)?;
    writer.getter(field)?;
    writer.setter(field)?;
    writer.class.write()
}

/// What `private fun getX(): T = x$delegate.value` did, as a static method of its own class.
pub(super) struct Delegated<'a> {
    pub(super) owner: &'a str,
    /// The class that reads the field holding the `Lazy`.
    pub(super) accessor: &'a str,
    pub(super) returned: &'a str,
}

pub(super) fn delegate_class(
    version: u32,
    class_name: &str,
    wanted: &Delegated<'_>,
) -> Option<Vec<u8>> {
    let mut writer = Writer::new(version, class_name)?;
    let mut body = Body::default();
    body.push(opcodes::ALOAD_0);
    let read = format!("(L{};)Lkotlin/Lazy;", wanted.owner);
    let call = Reference {
        owner: wanted.accessor,
        name: "get",
        descriptor: &read,
    };
    writer.invoke(&mut body, opcodes::INVOKESTATIC, call)?;
    let value = Reference {
        owner: "kotlin/Lazy",
        name: "getValue",
        descriptor: "()Ljava/lang/Object;",
    };
    let index = writer.class.pool.add_interface_method(value)?;
    body.indexed(opcodes::INVOKEINTERFACE, index);
    // The count of the call's slots and the byte that is always zero
    body.0.extend([1, 0]);
    let target = writer.class.pool.add_class(object_name(wanted.returned))?;
    body.indexed(opcodes::CHECKCAST, target);
    body.push(opcodes::ARETURN);
    let signature = format!("(L{};){}", wanted.owner, wanted.returned);
    writer.method(PUBLIC_STATIC_SYNTHETIC, "get", &signature, body)?;
    writer.class.write()
}
