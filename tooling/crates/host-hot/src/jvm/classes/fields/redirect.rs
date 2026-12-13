//! Applies the plan: sends every use of a moved field to its accessor, then swaps each class's
//! fields for the one that holds them and writes the accessors.

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item, Reference};
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes};
use crate::jvm::classes::fields::groups::{self, Needs, Planned};
use crate::jvm::classes::fields::initial::{code_of, initial_value, Wanted};
use crate::jvm::classes::fields::life;
use crate::jvm::classes::fields::names::{self, FIELDS_ATTRIBUTE, STATE_DESCRIPTOR, STATE_FIELD};
use crate::jvm::classes::fields::plan::{Classes, Key, Plan, Target};
use crate::jvm::classes::fields::synth::{
    accessor_class, delegate_class, life_class, Delegated, Field, LateField, Life,
};
use crate::jvm::classes::fields::{Rewritten, Running};
use crate::jvm::classes::jar::Entries;
use crate::jvm::classes::parse::ACC_STATIC;

/// Public, volatile, transient and synthetic: written by the accessors, seen by no serializer.
const STATE_ACCESS: u16 = 0x10c1;
/// The bytes of `getfield`, `putfield` and every call but two, which is why each replaces another.
const CALL_LENGTH: usize = 3;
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

/// Whether the method had a use to send.
fn redirect_method(class: &mut ClassFile, i_method: usize, plan: &Plan) -> Option<bool> {
    let method = class.methods.get(i_method)?;
    let mut code = code_of(class, method)?;
    let uses: Vec<(usize, Target)> = decode(&code.bytes)?
        .iter()
        .filter_map(|found| {
            let target = target_of(class, found.opcode, found.index()?, plan)?;
            Some((found.offset, target.clone()))
        })
        .collect();
    let is_changed = !uses.is_empty();
    for (offset, target) in uses {
        let index = call_index(class, &target)?;
        let [high, low] = index.to_be_bytes();
        let bytes = code.bytes.get_mut(offset..offset + CALL_LENGTH)?;
        bytes.copy_from_slice(&[opcodes::INVOKESTATIC, high, low]);
    }
    if is_changed {
        let body = code.write()?;
        let name = class.pool.add_text("Code")?;
        let method = class.methods.get_mut(i_method)?;
        let attribute = method
            .attributes
            .iter_mut()
            .find(|found| found.name == name)?;
        attribute.body = body;
    }
    Some(is_changed)
}

/// Sends every use in `class` of a moved field to the field's accessor, and says whether it had any.
pub(super) fn redirect(class: &mut ClassFile, plan: &Plan) -> bool {
    let mut is_changed = false;
    for i_method in 0..class.methods.len() {
        // A method without code has nothing to send
        is_changed |= redirect_method(class, i_method, plan).unwrap_or_default();
    }
    is_changed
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

/// Writes the class the objects are born and woken through, and lists the class to wake when the
/// build gives the objects that live something.
fn write_life(life: &Life<'_>, version: u32, result: &mut Rewritten) -> Option<()> {
    let name = names::life(life.owner);
    let bytes = life_class(version, &name, life)?;
    result.entries.insert(format!("{name}.class"), bytes);
    if life.is_behind() {
        result.wake.push(life.owner.to_owned());
    }
    Some(())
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
        match initial_value(&wanted) {
            Ok(Some(payload)) => Some(payload),
            Ok(None) => None,
            // What cannot be replayed is not run. A type that allows null starts there, and the note
            // says what it lacks; one that does not (a Kotlin non-null field) would fail every read,
            // so the class comes under a new name, whose objects are made with the value
            Err(why) => {
                let owner_name = owner.replace('/', ".");
                if accepts_default(class, key) {
                    result.notes.push(format!(
                        "living objects of {owner_name} start with null or zero in the new field {name}, which {why}: they have the value once they are made again",
                    ));
                    return None;
                }
                result.blocked.insert(
                    owner.clone(),
                    format!("field {name} has no value to start with"),
                );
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

    /// Writes the accessor of each field, and answers those that come with a first value.
    fn accessors(
        &self,
        owner: &str,
        class: &mut ClassFile,
        hook: Option<&str>,
        result: &mut Rewritten,
    ) -> Option<Vec<LateField>> {
        let stores = self.stores(owner, class)?;
        let mut late = Vec::new();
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
            if initial.is_some() {
                late.push(LateField {
                    accessor: name.clone(),
                    descriptor: field.1.clone(),
                    is_static: wanted.is_static,
                });
            }
        }
        Some(late)
    }

    /// Moves the fields and the statements of a class, and says whether its constructors have to
    /// report their objects.
    fn moved(&self, owner: &str, class: &mut ClassFile, result: &mut Rewritten) -> Option<bool> {
        // Asked before the class loses the methods that only reach a field
        let is_tracked = life::is_tracked(class);
        let planned = self.groups(owner, class, result)?;
        let check = planned.check.as_deref();
        let late = self.accessors(owner, class, check, result)?;
        if is_tracked {
            let wanted = Life {
                owner,
                check,
                late: &late,
            };
            write_life(&wanted, class.version, result)?;
        }
        self.reshape(owner, class)?;
        Some(is_tracked)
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

    /// Rewrites one class, and says whether its constructors have to report the objects they make.
    pub(super) fn finish(
        &self,
        owner: &str,
        class: &mut ClassFile,
        result: &mut Rewritten,
    ) -> bool {
        let done = self.moved(owner, class, result);
        if done.is_none() {
            let reason = "cannot be rewritten for a development run".to_owned();
            result.blocked.insert(owner.to_owned(), reason);
        }
        done.unwrap_or_default()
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

/// What marks a field of Kotlin type `T?`, for which null is a value.
const NULLABLE: &str = "Lorg/jetbrains/annotations/Nullable;";

/// Whether an object made without the field reads it right: a primitive is zero, which is a value
/// of its type, and a reference that is annotated nullable is null.
fn accepts_default(class: &ClassFile, (_, name, descriptor): &Key) -> bool {
    let is_primitive = !descriptor.starts_with(['L', '[']);
    if is_primitive {
        return true;
    }
    let field = class
        .fields
        .iter()
        .find(|item| class.signature(item) == Some((name.as_str(), descriptor.as_str())));
    let annotations =
        field.and_then(|item| class.attribute(&item.attributes, "RuntimeInvisibleAnnotations"));
    annotations.is_some_and(|attribute| {
        let (pairs, _) = attribute.body.as_chunks::<2>();
        pairs
            .iter()
            .any(|pair| class.pool.text(u16::from_be_bytes(*pair)) == Some(NULLABLE))
    })
}
