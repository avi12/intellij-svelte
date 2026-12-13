//! Lets an enum that runs gain constants. Their fields cannot be added to the class, so each is
//! kept in a slot, as a late static field is, made by the statement the class initializer makes it
//! with. `values`, `valueOf`, `entries` and every read of such a constant first have the runtime
//! append it to the enum's values. A table Kotlin builds for a `when` over the enum is as long as
//! the values were when it was made, so it comes as a new class.

use crate::jvm::classes::parse::ACC_ENUM;
use std::collections::hash_map::DefaultHasher;
use std::collections::{BTreeMap, BTreeSet};
use std::hash::{Hash as _, Hasher as _};

use crate::jvm::classes::fields::bytecode::class_file::{ClassFile, Reference};
use crate::jvm::classes::fields::bytecode::instructions::{decode, opcodes, Code};
use crate::jvm::classes::fields::initial::{code_of, initial_value, Wanted};
use crate::jvm::classes::fields::names;
use crate::jvm::classes::fields::plan::{Classes, Plan, Target};
use crate::jvm::classes::fields::redirect::redirect;
use crate::jvm::classes::fields::synth::{accessor_class, constant_class, join_class, Field};
use crate::jvm::classes::fields::{physical_fields, Rewritten};
use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::{parse, rewrite_texts};

const OPERAND_LENGTH: usize = 2;

/// What Kotlin ends the name of a `when` table's class with.
const TABLES_SUFFIX: &str = "$WhenMappings";

/// The enums that gained constants since the running class was made, each with those, in the order
/// the sources have them, and where their uses go.
#[derive(Default)]
pub(super) struct Grown {
    constants: BTreeMap<String, Vec<String>>,
    pub(super) uses: Plan,
}

fn added_constants(name: &str, class: &ClassFile, running: &[u8]) -> Vec<String> {
    let kept: BTreeSet<String> = physical_fields(running)
        .into_iter()
        .map(|(field, _)| field)
        .collect();
    let own = format!("L{name};");
    class
        .fields
        .iter()
        .filter(|field| field.access & ACC_ENUM != 0)
        .filter_map(|field| class.signature(field))
        .filter(|(field, descriptor)| *descriptor == own && !kept.contains(*field))
        .map(|(field, _)| field.to_owned())
        .collect()
}

pub(super) fn grown(classes: &Classes, running: &Entries) -> Grown {
    let mut found = Grown::default();
    for (name, class) in classes {
        let is_enum = class.access & ACC_ENUM != 0;
        let Some(before) = running.get(&format!("{name}.class")).filter(|_| is_enum) else {
            continue;
        };
        let added = added_constants(name, class, before);
        if added.is_empty() {
            continue;
        }
        let descriptor = format!("L{name};");
        for constant in &added {
            let key = (name.clone(), constant.clone(), descriptor.clone());
            let read = Target {
                class: names::constant(name, constant),
                method: "get",
                descriptor: format!("(){descriptor}"),
            };
            let write = Target {
                class: names::accessor(name, constant, &descriptor),
                method: "set",
                descriptor: format!("({descriptor})V"),
            };
            found.uses.reads.insert(key.clone(), read);
            found.uses.writes.insert(key, write);
        }
        found.constants.insert(name.clone(), added);
    }
    found
}

/// Puts a call of `join` ahead of a method's code, which has no jump that could move.
fn join_first(class: &mut ClassFile, signature: (&str, &str), join: &str) -> Option<()> {
    let i_method = class
        .methods
        .iter()
        .position(|method| class.signature(method) == Some(signature));
    // `entries` is Kotlin's alone
    let Some(i_method) = i_method else {
        return Some(());
    };
    let mut code = code_of(class, class.methods.get(i_method)?)?;
    let index = class.pool.add_method(Reference {
        owner: join,
        name: "join",
        descriptor: "()V",
    })?;
    let [high, low] = index.to_be_bytes();
    code.bytes.splice(0..0, [opcodes::INVOKESTATIC, high, low]);
    // Line numbers and local ranges say offsets the call moved
    code.attributes.clear();
    replace_code(class, i_method, &code)
}

/// The class with each read of a renewed table sent to its new class, or nothing when it reads
/// none. Only the reads change: what the class says of its nested classes has to stay.
fn repointed(bytes: &[u8], renewed: &BTreeMap<String, String>) -> Option<Vec<u8>> {
    let mut class = ClassFile::read(bytes)?;
    let mut is_changed = false;
    for i_method in 0..class.methods.len() {
        let Some(mut code) = class
            .methods
            .get(i_method)
            .and_then(|method| code_of(&class, method))
        else {
            continue;
        };
        let reads: Vec<(usize, String, String, String)> = decode(&code.bytes)?
            .iter()
            .filter(|found| found.opcode == opcodes::GETSTATIC)
            .filter_map(|found| {
                let read = class.pool.reference(found.index()?)?;
                let table = renewed.get(read.owner)?;
                let (name, descriptor) = (read.name.to_owned(), read.descriptor.to_owned());
                Some((found.offset, table.clone(), name, descriptor))
            })
            .collect();
        if reads.is_empty() {
            continue;
        }
        for (offset, owner, name, descriptor) in &reads {
            let index = class.pool.add_field(Reference {
                owner,
                name,
                descriptor,
            })?;
            let operand = code
                .bytes
                .get_mut(offset + 1..offset + 1 + OPERAND_LENGTH)?;
            operand.copy_from_slice(&index.to_be_bytes());
        }
        replace_code(&mut class, i_method, &code)?;
        is_changed = true;
    }
    is_changed.then(|| class.write()).flatten()
}

fn replace_code(class: &mut ClassFile, i_method: usize, code: &Code) -> Option<()> {
    let body = code.write()?;
    let name = class.pool.add_text("Code")?;
    let method = class.methods.get_mut(i_method)?;
    let attribute = method
        .attributes
        .iter_mut()
        .find(|found| found.name == name)?;
    attribute.body = body;
    Some(())
}

impl Grown {
    /// The accessor of one added constant, with the statement that makes it.
    fn accessor(
        &self,
        owner: &str,
        class: &mut ClassFile,
        constant: &str,
        result: &mut Rewritten,
    ) -> Result<String, String> {
        let unwritable = || "cannot be written".to_owned();
        let descriptor = format!("L{owner};");
        let mut stores = Vec::new();
        for target in self.uses.writes.values() {
            let reference = Reference {
                owner: &target.class,
                name: target.method,
                descriptor: &target.descriptor,
            };
            stores.push(class.pool.add_method(reference).ok_or_else(unwritable)?);
        }
        let name = names::accessor(owner, constant, &descriptor);
        let setter = class
            .pool
            .add_method(Reference {
                owner: &name,
                name: "set",
                descriptor: &format!("({descriptor})V"),
            })
            .ok_or_else(unwritable)?;
        let wanted = Wanted {
            class,
            is_static: true,
            setter,
            stores: &stores,
            kept: &|_| None,
        };
        let initial = initial_value(&wanted)?.ok_or("is made by no statement")?;
        let field = Field {
            owner,
            name: constant,
            descriptor: &descriptor,
            is_static: true,
            initial: Some(&initial),
            hook: None,
        };
        let bytes = accessor_class(class.version, &name, &field).ok_or_else(unwritable)?;
        result.entries.insert(format!("{name}.class"), bytes);
        Ok(name)
    }

    fn grow(
        &self,
        owner: &str,
        constants: &[String],
        class: &mut ClassFile,
        result: &mut Rewritten,
    ) -> Result<(), String> {
        let unwritable = || "adds constants that cannot be written".to_owned();
        let join = names::join(owner);
        let mut accessors = Vec::new();
        for constant in constants {
            let accessor = self
                .accessor(owner, class, constant, result)
                .map_err(|why| format!("adds constant {constant}, which {why}"))?;
            let name = names::constant(owner, constant);
            let bytes = constant_class(class.version, &name, owner, &join, &accessor)
                .ok_or_else(unwritable)?;
            result.entries.insert(format!("{name}.class"), bytes);
            accessors.push(accessor);
        }
        let accessors: Vec<&str> = accessors.iter().map(String::as_str).collect();
        let bytes = join_class(class.version, &join, owner, &accessors).ok_or_else(unwritable)?;
        result.entries.insert(format!("{join}.class"), bytes);
        let values = format!("()[L{owner};");
        let value_of = format!("(Ljava/lang/String;)L{owner};");
        for signature in [
            ("values", values.as_str()),
            ("valueOf", value_of.as_str()),
            ("getEntries", "()Lkotlin/enums/EnumEntries;"),
        ] {
            join_first(class, signature, &join).ok_or_else(unwritable)?;
        }
        class.fields.retain(|field| {
            let name = class.pool.text(field.name);
            !constants.iter().any(|added| name == Some(added))
        });
        Ok(())
    }

    /// Takes the added constants out of their enums and writes what reaches them; the enums changed.
    pub(super) fn apply(&self, classes: &mut Classes, result: &mut Rewritten) -> BTreeSet<String> {
        let mut changed = BTreeSet::new();
        for (owner, constants) in &self.constants {
            let Some(class) = classes.get_mut(owner) else {
                continue;
            };
            match self.grow(owner, constants, class, result) {
                Ok(()) => {
                    changed.insert(owner.clone());
                }
                Err(reason) => {
                    result.blocked.insert(owner.clone(), reason);
                }
            }
        }
        changed
    }

    /// A `when` table as the sources have it, reading the added constants where they now are, with
    /// the name that says what it holds; nothing for a class that is no table, or is one the
    /// running class already is: a table over a grown enum, or one that lost or gained a mapping.
    fn table(&self, entry: &str, bytes: &[u8], running: &Entries) -> Option<(String, Vec<u8>)> {
        let name = class_name(entry)?;
        if !name.ends_with(TABLES_SUFFIX) {
            return None;
        }
        let types = parse(bytes)?.types;
        let over: Vec<_> = self
            .constants
            .iter()
            .filter(|(owner, _)| types.contains(*owner))
            .collect();
        let is_reshaped = running
            .get(entry)
            .is_some_and(|before| physical_fields(before) != physical_fields(bytes));
        let is_unchanged = over.is_empty() && !is_reshaped;
        if is_unchanged {
            return None;
        }
        let mut class = ClassFile::read(bytes)?;
        redirect(&mut class, &self.uses);
        let written = class.write()?;
        let mut hasher = DefaultHasher::new();
        (&written, over).hash(&mut hasher);
        Some((name.to_owned(), names::tables(name, hasher.finish()))).map(|(name, new_name)| {
            let rename = |text: &str| (text == name).then(|| new_name.clone());
            let copy = rewrite_texts(&written, &rename).unwrap_or(written);
            (new_name, copy)
        })
    }

    /// Gives each `when` table over a grown enum a name that says what it holds, so the JVM makes
    /// it again, and leaves the running one as it is.
    pub(super) fn renew_tables(&self, built: &Entries, running: &Entries, entries: &mut Entries) {
        let tables: BTreeMap<&str, (String, Vec<u8>)> = built
            .iter()
            .filter_map(|(entry, bytes)| {
                Some((class_name(entry)?, self.table(entry, bytes, running)?))
            })
            .collect();
        let renewed: BTreeMap<String, String> = tables
            .iter()
            .map(|(name, (new_name, _))| ((*name).to_owned(), new_name.clone()))
            .collect();
        if renewed.is_empty() {
            return;
        }
        let mut written = Vec::new();
        for (entry, bytes) in entries.iter() {
            let is_table = class_name(entry).is_some_and(|name| tables.contains_key(name));
            if is_table {
                written.extend(
                    running
                        .get(entry)
                        .map(|before| (entry.clone(), before.clone())),
                );
                continue;
            }
            written.extend(repointed(bytes, &renewed).map(|bytes| (entry.clone(), bytes)));
        }
        let copies = tables.into_values();
        written.extend(copies.map(|(name, bytes)| (format!("{name}.class"), bytes)));
        entries.extend(written);
    }
}
