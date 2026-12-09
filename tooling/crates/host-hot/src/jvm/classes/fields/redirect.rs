//! Applies the plan: sends every use of a moved field to its accessor, then swaps each class's
//! fields for the one that holds them and writes the accessors.

use std::collections::BTreeSet;

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item, Reference};
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes};
use crate::jvm::classes::fields::groups::{self, Needs, Planned};
use crate::jvm::classes::fields::initial::{code_of, initial_value, Wanted, NEEDS_PARAMETER};
use crate::jvm::classes::fields::names::{FIELDS_ATTRIBUTE, STATE_DESCRIPTOR, STATE_FIELD};
use crate::jvm::classes::fields::plan::{Classes, Key, Plan, Target};
use crate::jvm::classes::fields::synth::{accessor_class, delegate_class, Delegated, Field};
use crate::jvm::classes::fields::{Rewritten, Running};
use crate::jvm::classes::jar::Entries;
use crate::jvm::classes::parse::ACC_STATIC;

/// Public, volatile, transient and synthetic: written by the accessors, seen by no serializer.
const STATE_ACCESS: u16 = 0x10c1;
/// The bytes of `getfield`, `putfield` and every call but two, which is why each replaces another.
const CALL_LENGTH: usize = 3;
/// What a call's name suggests when it hangs something on an event.
const WIRING_CALLS: [&str; 3] = ["subscribe", "connect", "register"];

#[derive(Debug, Default)]
pub(super) struct Redirected {
    pub(super) is_changed: bool,
    pub(super) read: BTreeSet<Key>,
}

fn target_of<'a>(class: &ClassFile, opcode: u8, index: u16, plan: &'a Plan) -> Option<&'a Target> {
    let found = class.pool.reference(index)?;
    let key = (
        found.owner.to_owned(),
        found.name.to_owned(),
        found.descriptor.to_owned(),
    );
    match opcode {
        opcodes::GETFIELD | opcodes::GETSTATIC => plan.reads.get(&key),
        opcodes::PUTFIELD | opcodes::PUTSTATIC => plan.writes.get(&key),
        opcodes::INVOKEVIRTUAL | opcodes::INVOKESPECIAL | opcodes::INVOKESTATIC => {
            plan.calls.get(&key)
        }
        _ => None,
    }
}

fn call_index(class: &mut ClassFile, target: &Target) -> Option<u16> {
    class.pool.add_method(Reference {
        owner: &target.class,
        name: target.method,
        descriptor: &target.descriptor,
    })
}

fn redirect_method(class: &mut ClassFile, i_method: usize, plan: &Plan) -> Option<Redirected> {
    let method = class.methods.get(i_method)?;
    let is_constructor = matches!(class.signature(method)?.0, "<init>" | "<clinit>");
    let mut code = code_of(class, method)?;
    let uses: Vec<(usize, Target)> = decode(&code.bytes)?
        .iter()
        .filter_map(|found| {
            let target = target_of(class, found.opcode, found.index()?, plan)?;
            Some((found.offset, target.clone()))
        })
        .collect();
    let mut found = Redirected::default();
    for (offset, target) in uses {
        let index = call_index(class, &target)?;
        let [high, low] = index.to_be_bytes();
        let bytes = code.bytes.get_mut(offset..offset + CALL_LENGTH)?;
        bytes.copy_from_slice(&[opcodes::INVOKESTATIC, high, low]);
        found.is_changed = true;
        found.read.extend(target.reads.filter(|_| !is_constructor));
    }
    if found.is_changed {
        let body = code.write()?;
        let name = class.pool.add_text("Code")?;
        let method = class.methods.get_mut(i_method)?;
        let attribute = method
            .attributes
            .iter_mut()
            .find(|found| found.name == name)?;
        attribute.body = body;
    }
    Some(found)
}

/// Sends every use in `class` of a moved field to the field's accessor.
pub(super) fn redirect(class: &mut ClassFile, plan: &Plan) -> Redirected {
    let mut all = Redirected::default();
    for i_method in 0..class.methods.len() {
        // A method without code has nothing to send
        let found = redirect_method(class, i_method, plan).unwrap_or_default();
        all.is_changed |= found.is_changed;
        all.read.extend(found.read);
    }
    all
}

/// The pool indices through which a class stores its own fields, and for each moved field that
/// every living object has, how its value is read back.
struct Stores {
    all: Vec<u16>,
    readable: Vec<(u16, [u8; 3])>,
}

pub(super) struct Context<'a> {
    pub(super) plan: &'a Plan,
    pub(super) running: &'a Running,
    /// The fields something outside a constructor reads.
    pub(super) read: &'a BTreeSet<Key>,
    /// The classes the JVM runs.
    pub(super) entries: &'a Entries,
}

fn key(owner: &str, field: &(String, String)) -> Key {
    (owner.to_owned(), field.0.clone(), field.1.clone())
}

fn indexed(opcode: u8, index: u16) -> [u8; 3] {
    let [high, low] = index.to_be_bytes();
    [opcode, high, low]
}

fn is_wiring(payload: &str) -> bool {
    use base64::engine::general_purpose::STANDARD;
    use base64::Engine as _;
    let decoded = STANDARD.decode(payload).ok();
    let Some(class) = decoded.as_deref().and_then(ClassFile::read) else {
        return false;
    };
    let code = class.methods.first().and_then(|run| code_of(&class, run));
    let Some(code) = code else {
        return false;
    };
    decode(&code.bytes)
        .unwrap_or_default()
        .iter()
        .filter_map(|found| class.pool.reference(found.index()?))
        .any(|called| {
            let is_listener = called.name.starts_with("add") && called.name.ends_with("Listener");
            is_listener
                || WIRING_CALLS
                    .iter()
                    .any(|name| called.name.starts_with(name))
        })
}

impl Context<'_> {
    fn stores(&self, owner: &str, class: &mut ClassFile) -> Option<Stores> {
        let mut stores = Stores {
            all: Vec::new(),
            readable: Vec::new(),
        };
        for field in self.plan.classes.get(owner)? {
            let key = key(owner, field);
            let set = call_index(class, self.plan.writes.get(&key)?)?;
            stores.all.push(set);
            if !self.running.is_late(&key) {
                let get = call_index(class, self.plan.reads.get(&key)?)?;
                stores
                    .readable
                    .push((set, indexed(opcodes::INVOKESTATIC, get)));
            }
        }
        // A field that stayed in the class is read as ever
        let kept: Vec<(String, String)> = class
            .fields
            .iter()
            .filter(|field| field.access & ACC_STATIC == 0)
            .filter_map(|field| class.signature(field))
            .map(|(name, descriptor)| (name.to_owned(), descriptor.to_owned()))
            .filter(|field| !self.plan.writes.contains_key(&key(owner, field)))
            .collect();
        for (name, descriptor) in &kept {
            let index = class.pool.add_field(Reference {
                owner,
                name,
                descriptor,
            })?;
            stores.all.push(index);
            stores
                .readable
                .push((index, indexed(opcodes::GETFIELD, index)));
        }
        Some(stores)
    }

    /// The first value of a field that living objects lack, with what to say of it.
    fn late_value(
        &self,
        class: &ClassFile,
        stores: &Stores,
        key: &Key,
        result: &mut Rewritten,
    ) -> Option<String> {
        let (owner, name, _) = key;
        let target = self.plan.writes.get(key)?;
        let mut scratch = class.clone();
        let setter = call_index(&mut scratch, target)?;
        let wanted = Wanted {
            class: &scratch,
            is_static: self.plan.statics.contains(key),
            setter,
            stores: &stores.all,
            kept: &|index| {
                let found = stores.readable.iter().find(|(set, _)| *set == index);
                found.map(|(_, read)| *read)
            },
        };
        let dotted = owner.replace('/', ".");
        match initial_value(&wanted) {
            Ok(Some(payload)) => {
                if !self.read.contains(key) {
                    result.notes.push(format!(
                        "{dotted}.{name} is only given its value when read, and nothing reads it"
                    ));
                } else if is_wiring(&payload) {
                    result.notes.push(format!(
                        "{dotted}.{name} wires its listeners when first read, not at the swap"
                    ));
                }
                Some(payload)
            }
            Ok(None) => None,
            // Objects made before the build never had the value: they get the type's default
            Err(why) if why.starts_with(NEEDS_PARAMETER) => {
                result.notes.push(format!(
 "{dotted}.{name} is the default of its type on objects made before the build: it is a constructor parameter they never had"
                ));
                None
            }
            Err(why) => {
                let reason = format!("adds field {name}, which {why}");
                result.blocked.entry(owner.clone()).or_insert(reason);
                None
            }
        }
    }

    /// Moves the statements the class gained; the class its fields' uses ask first, if it has any.
    fn groups(
        &self,
        owner: &str,
        class: &mut ClassFile,
        result: &mut Rewritten,
    ) -> Option<Planned> {
        let stores = self.stores(owner, class)?;
        let running = self
            .entries
            .get(&format!("{owner}.class"))
            .and_then(|bytes| ClassFile::read(bytes));
        let kept = |index: u16| {
            let found = stores.readable.iter().find(|(set, _)| *set == index);
            found.map(|(_, read)| *read)
        };
        let needs = Needs {
            owner,
            running: running.as_ref(),
            stores: &stores.all,
            kept: &kept,
        };
        groups::plan(&needs, class, result)
    }

    fn accessors(
        &self,
        owner: &str,
        class: &mut ClassFile,
        hook: Option<&str>,
        result: &mut Rewritten,
    ) -> Option<()> {
        let stores = self.stores(owner, class)?;
        for field in self.plan.classes.get(owner)? {
            let key = key(owner, field);
            let is_late = self.running.is_late(&key);
            let initial = is_late
                .then(|| self.late_value(class, &stores, &key, result))
                .flatten();
            let name = &self.plan.writes.get(&key)?.class;
            let wanted = Field {
                owner,
                name: &field.0,
                descriptor: &field.1,
                is_static: self.plan.statics.contains(&key),
                initial: initial.as_deref(),
                hook,
            };
            let bytes = accessor_class(class.version, name, &wanted)?;
            result.entries.insert(format!("{name}.class"), bytes);
        }
        Some(())
    }

    /// The field list, the one state field, and no moved field nor shortcut.
    fn reshape(&self, owner: &str, class: &mut ClassFile) -> Option<()> {
        let moved = self.plan.classes.get(owner)?;
        let mut list = u16::try_from(moved.len()).ok()?.to_be_bytes().to_vec();
        for field in moved {
            let is_late = self.running.is_late(&key(owner, field));
            let name = class.pool.add_text(&field.0)?;
            let descriptor = class.pool.add_text(&field.1)?;
            for value in [u16::from(is_late), name, descriptor] {
                list.extend(value.to_be_bytes());
            }
        }
        let is_kept = |class: &ClassFile, item: &Item, gone: &dyn Fn(&Key) -> bool| {
            class.signature(item).is_some_and(|(name, descriptor)| {
                !gone(&(owner.to_owned(), name.to_owned(), descriptor.to_owned()))
            })
        };
        let fields: Vec<Item> = class
            .fields
            .iter()
            .filter(|item| is_kept(class, item, &|key| self.plan.writes.contains_key(key)))
            .cloned()
            .collect();
        let methods: Vec<Item> = class
            .methods
            .iter()
            .filter(|item| is_kept(class, item, &|key| self.plan.calls.contains_key(key)))
            .cloned()
            .collect();
        class.fields = fields;
        class.methods = methods;
        let state = Item {
            access: STATE_ACCESS,
            name: class.pool.add_text(STATE_FIELD)?,
            descriptor: class.pool.add_text(STATE_DESCRIPTOR)?,
            attributes: Vec::new(),
        };
        class.fields.push(state);
        class.attributes.push(Attribute {
            name: class.pool.add_text(FIELDS_ATTRIBUTE)?,
            body: list,
        });
        Some(())
    }

    pub(super) fn finish(&self, owner: &str, class: &mut ClassFile, result: &mut Rewritten) {
        let done = self
            .groups(owner, class, result)
            .and_then(|planned| self.accessors(owner, class, planned.check.as_deref(), result))
            .and_then(|()| self.reshape(owner, class));
        if done.is_none() {
            let reason = "cannot be rewritten for a development run".to_owned();
            result.blocked.insert(owner.to_owned(), reason);
        }
    }

    pub(super) fn write_delegates(&self, classes: &Classes, result: &mut Rewritten) {
        for delegate in &self.plan.delegates {
            let Some(class) = classes.get(&delegate.owner) else {
                continue;
            };
            let wanted = Delegated {
                owner: &delegate.owner,
                accessor: &delegate.accessor,
                returned: &delegate.returned,
            };
            if let Some(bytes) = delegate_class(class.version, &delegate.class, &wanted) {
                let entry = format!("{}.class", delegate.class);
                result.entries.insert(entry, bytes);
            }
        }
    }
}
