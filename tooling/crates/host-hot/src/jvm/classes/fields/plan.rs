//! Which classes keep their state in one field, which of their fields move into it, and which of
//! their methods only reach one of those, so that a caller may be sent straight to the accessor.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::bytecode::class_file::{ClassFile, Item};
use crate::jvm::classes::fields::bytecode::instructions::{
    decode, opcodes, parameters, Instruction,
};
use crate::jvm::classes::fields::delegated;
use crate::jvm::classes::fields::initial::{after_super, code_of};
use crate::jvm::classes::fields::names::{self, GENERATED_MARK, RUNTIME_PACKAGE};
use crate::jvm::classes::parse::{ACC_FINAL, ACC_INTERFACE, ACC_PRIVATE, ACC_PUBLIC, ACC_STATIC};

const ACC_SYNTHETIC: u16 = 0x1000;
/// What marks a class the platform writes to disk by reading it reflectively.
const SERIALIZED_ANNOTATIONS: &str = "Lcom/intellij/util/xmlb/annotations/";
/// The instructions of a setter's null check.
const NULL_CHECK: usize = 3;
const SERIALIZABLE: &str = "java/io/Serializable";
const OBJECT: &str = "java/lang/Object";
const LAZY: &str = "kotlin/Lazy";
/// What the compiler appends to the field that holds the delegate of a property.
const DELEGATE_SUFFIX: &str = "$delegate";

/// A member as the code names it: the class, the name, the descriptor.
pub(super) type Key = (String, String, String);

pub(super) type Classes = BTreeMap<String, ClassFile>;

/// Where a use of a field, or a call of a method that only reaches one, now goes.
#[derive(Debug, Clone)]
pub(super) struct Target {
    pub(super) class: String,
    pub(super) method: &'static str,
    pub(super) descriptor: String,
}

/// A private getter of a delegated property, which gets a class of its own.
#[derive(Debug)]
pub(super) struct Delegate {
    pub(super) class: String,
    pub(super) owner: String,
    pub(super) accessor: String,
    pub(super) returned: String,
}

#[derive(Debug, Default)]
pub(super) struct Plan {
    /// The rewritten classes, each with the fields that move, as name and descriptor.
    pub(super) classes: BTreeMap<String, Vec<(String, String)>>,
    pub(super) reads: BTreeMap<Key, Target>,
    pub(super) writes: BTreeMap<Key, Target>,
    /// Calls of the methods that go away.
    pub(super) calls: BTreeMap<Key, Target>,
    pub(super) delegates: Vec<Delegate>,
    /// The moved fields that are static: their class holds one value for all, in a state of its own.
    pub(super) statics: BTreeSet<Key>,
}

fn is_serialized(class: &ClassFile) -> bool {
    let is_serializable = class
        .interfaces
        .iter()
        .any(|&index| class.pool.class(index) == Some(SERIALIZABLE));
    is_serializable || class.pool.has_text_starting(SERIALIZED_ANNOTATIONS)
}

pub(super) fn is_eligible(name: &str, class: &ClassFile) -> bool {
    let is_interface = class.access & ACC_INTERFACE != 0;
    let is_ours = name.starts_with(RUNTIME_PACKAGE) || name.contains(GENERATED_MARK);
    let is_module = name.ends_with("-info");
    !is_interface && !is_ours && !is_module && !is_serialized(class)
}

/// The fields a constructor stores before `this` is initialized, where no call could take it.
fn stored_early(class: &ClassFile) -> BTreeSet<String> {
    let mut found = BTreeSet::new();
    for method in &class.methods {
        let is_constructor = class
            .signature(method)
            .is_some_and(|found| found.0 == "<init>");
        let code = is_constructor.then(|| code_of(class, method)).flatten();
        let Some(code) = code else {
            continue;
        };
        let instructions = decode(&code.bytes).unwrap_or_default();
        let initialized = after_super(class, &instructions).unwrap_or(instructions.len());
        found.extend(
            instructions
                .iter()
                .take(initialized)
                .filter(|instruction| instruction.opcode == opcodes::PUTFIELD)
                .filter_map(|instruction| class.pool.reference(instruction.index()?))
                .map(|reference| reference.name.to_owned()),
        );
    }
    found
}

/// The private instance fields nothing reaches by name: an annotated one is read reflectively.
fn movable_fields(class: &ClassFile) -> Vec<(String, String)> {
    let early = stored_early(class);
    class
        .fields
        .iter()
        .filter(|field| {
            let is_private = field.access & (ACC_PRIVATE | ACC_STATIC) == ACC_PRIVATE;
            let is_annotated = class
                .attribute(&field.attributes, "RuntimeVisibleAnnotations")
                .is_some();
            is_private && !is_annotated
        })
        .filter_map(|field| class.signature(field))
        .filter(|(name, _)| !early.contains(*name))
        .map(|(name, descriptor)| (name.to_owned(), descriptor.to_owned()))
        .collect()
}

/// The public constant field that holds the one instance of an `object` or of a companion, which
/// only the plugin's own Kotlin reaches, so a class may gain one.
fn is_singleton(class: &ClassFile, field: &Item) -> bool {
    let is_public_constant =
        field.access & (ACC_PUBLIC | ACC_STATIC | ACC_FINAL) == ACC_PUBLIC | ACC_STATIC | ACC_FINAL;
    let owner = class.name().unwrap_or_default();
    let is_own = class.signature(field).is_some_and(|(name, descriptor)| {
        let is_nested = descriptor.starts_with(&format!("L{owner}$"));
        (name == "Companion" && is_nested)
            || (name == "INSTANCE" && descriptor == format!("L{owner};"))
    });
    is_public_constant && is_own
}

/// The private static fields nothing reaches by name or constant: the properties of an `object`, a
/// companion or a file, each of which a class that runs may gain.
fn movable_statics(class: &ClassFile) -> Vec<(String, String)> {
    class
        .fields
        .iter()
        .filter(|field| {
            let is_private = field.access & (ACC_PRIVATE | ACC_STATIC) == ACC_PRIVATE | ACC_STATIC;
            let is_annotated = class
                .attribute(&field.attributes, "RuntimeVisibleAnnotations")
                .is_some();
            // A constant is in every use of it, and the compiler's own fields are read by name
            let is_constant = class
                .attribute(&field.attributes, "ConstantValue")
                .is_some();
            let is_array = class
                .signature(field)
                .is_some_and(|(name, _)| name.starts_with(delegated::ARRAY));
            let is_synthetic = field.access & ACC_SYNTHETIC != 0 && !is_array;
            let is_singleton = is_singleton(class, field);
            (is_private || is_singleton || is_array)
                && !is_annotated
                && !is_constant
                && !is_synthetic
        })
        .filter_map(|field| class.signature(field))
        .filter(|(name, _)| {
            let is_compilers = name.contains('$') && !name.starts_with(delegated::ARRAY);
            let is_instance = *name == "INSTANCE" || *name == "Companion";
            !is_compilers || name.ends_with(DELEGATE_SUFFIX) || is_instance
        })
        .map(|(name, descriptor)| (name.to_owned(), descriptor.to_owned()))
        .collect()
}

/// Whether every supertype is in the plugin and none declares the method: removing it then breaks
/// no call from outside.
fn is_own_alone(classes: &Classes, class: &ClassFile, signature: (&str, &str)) -> bool {
    let supertypes = |class: &ClassFile| -> Vec<String> {
        std::iter::once(class.parent)
            .chain(class.interfaces.iter().copied())
            .filter_map(|index| class.pool.class(index).map(str::to_owned))
            .collect()
    };
    let mut queue = supertypes(class);
    while let Some(name) = queue.pop() {
        let is_root = name == OBJECT;
        if is_root {
            continue;
        }
        let Some(found) = classes.get(&name) else {
            return false;
        };
        let is_declared = found
            .methods
            .iter()
            .any(|method| found.signature(method) == Some(signature));
        if is_declared {
            return false;
        }
        queue.extend(supertypes(found));
    }
    true
}

/// What a method does when all it does is reach one field.
enum Shortcut {
    Read(Key),
    Write(Key),
    Delegated(Key),
}

fn field_of(class: &ClassFile, instruction: &Instruction<'_>, opcode: u8) -> Option<Key> {
    let is_wanted = instruction.opcode == opcode;
    let found = class.pool.reference(instruction.index()?)?;
    is_wanted.then(|| {
        (
            found.owner.to_owned(),
            found.name.to_owned(),
            found.descriptor.to_owned(),
        )
    })
}

fn is_return(instruction: &Instruction<'_>) -> bool {
    (opcodes::IRETURN..=opcodes::ARETURN).contains(&instruction.opcode)
}

/// `aload_1`, a name and `checkNotNullParameter`, which a setter starts with.
fn checked<'a, 'b>(class: &ClassFile, code: &'b [Instruction<'a>]) -> &'b [Instruction<'a>] {
    let is_checked = code
        .get(2)
        .and_then(|call| class.pool.reference(call.index()?))
        .is_some_and(|call| call.name == "checkNotNullParameter");
    code.get(if is_checked { NULL_CHECK } else { 0 }..)
        .unwrap_or_default()
}

fn shortcut(class: &ClassFile, method: &Item) -> Option<Shortcut> {
    let code = code_of(class, method)?;
    let instructions = decode(&code.bytes)?;
    let (receiver, rest) = checked(class, &instructions).split_first()?;
    let is_on_this = receiver.opcode == opcodes::ALOAD_0;
    if !is_on_this {
        return None;
    }
    match rest {
        [read, last] if is_return(last) => {
            field_of(class, read, opcodes::GETFIELD).map(Shortcut::Read)
        }
        [load, write, last] if last.opcode == opcodes::RETURN && load.locals().0 == Some(1) => {
            field_of(class, write, opcodes::PUTFIELD).map(Shortcut::Write)
        }
        [read, middle @ .., cast, last] if last.opcode == opcodes::ARETURN => {
            let is_lazy = middle.iter().all(|found| {
                found.locals() != (None, None) || found.opcode == opcodes::INVOKEINTERFACE
            }) && middle.iter().any(|found| {
                let called = found.index().and_then(|index| class.pool.reference(index));
                called.is_some_and(|called| called.owner == LAZY && called.name == "getValue")
            });
            let is_cast = cast.opcode == opcodes::CHECKCAST;
            (is_lazy && is_cast)
                .then(|| field_of(class, read, opcodes::GETFIELD))
                .flatten()
                .map(Shortcut::Delegated)
        }
        _ => None,
    }
}

impl Plan {
    fn moves(&self, key: &Key) -> Option<&Target> {
        self.reads.get(key)
    }

    fn add_fields(
        &mut self,
        owner: &str,
        fields: Vec<(String, String)>,
        statics: &[(String, String)],
    ) {
        let fields: Vec<(String, String)> =
            fields.into_iter().chain(statics.iter().cloned()).collect();
        for (name, descriptor) in &fields {
            let key = (owner.to_owned(), name.clone(), descriptor.clone());
            let class = names::accessor(owner, name, descriptor);
            let is_static = statics.contains(&(name.clone(), descriptor.clone()));
            if is_static {
                self.statics.insert(key.clone());
            }
            // A static field has no object to name: the accessor is of the class
            let receiver = if is_static {
                String::new()
            } else {
                format!("L{owner};")
            };
            let read = Target {
                class: class.clone(),
                method: "get",
                descriptor: format!("({receiver}){descriptor}"),
            };
            let write = Target {
                class,
                method: "set",
                descriptor: format!("({receiver}{descriptor})V"),
            };
            self.reads.insert(key.clone(), read);
            self.writes.insert(key, write);
        }
        self.classes.insert(owner.to_owned(), fields);
    }

    fn add_shortcut(&mut self, classes: &Classes, owner: &str, method: &Item) -> Option<()> {
        let class = classes.get(owner)?;
        let (name, descriptor) = class.signature(method)?;
        let (taken, returned) = parameters(descriptor)?;
        let is_static = method.access & ACC_STATIC != 0;
        // Kotlin's own way into a private field for a lambda or a nested class
        let is_bridge = is_static
            && method.access & ACC_SYNTHETIC != 0
            && name.starts_with("access$")
            && taken.first() == Some(&format!("L{owner};").as_str());
        let is_property = !is_static
            && ["get", "set", "is"]
                .iter()
                .any(|prefix| name.starts_with(prefix));
        let is_private = method.access & ACC_PRIVATE != 0;
        let is_unreachable = is_private
            || (class.access & ACC_FINAL != 0 && is_own_alone(classes, class, (name, descriptor)));
        if !(is_bridge || is_property && is_unreachable) {
            return Some(());
        }
        let key = (owner.to_owned(), name.to_owned(), descriptor.to_owned());
        let wanted = usize::from(is_bridge);
        let target = match shortcut(class, method)? {
            Shortcut::Read(field) if taken.len() == wanted => self.moves(&field)?.clone(),
            Shortcut::Write(field) if taken.len() == wanted + 1 && returned == "V" => {
                self.writes.get(&field)?.clone()
            }
            Shortcut::Delegated(field) if is_private && taken.is_empty() => {
                let accessor = self.moves(&field)?.class.clone();
                let class = names::delegate_getter(owner, name, returned);
                self.delegates.push(Delegate {
                    class: class.clone(),
                    owner: owner.to_owned(),
                    accessor,
                    returned: returned.to_owned(),
                });
                Target {
                    class,
                    method: "get",
                    descriptor: format!("(L{owner};){returned}"),
                }
            }
            _ => return Some(()),
        };
        self.calls.insert(key, target);
        Some(())
    }

    /// `running` says whether a class that runs now is a rewritten one: one that is not stays so.
    /// A field the running class has itself stays where it is, whatever the rewrite would do:
    /// `is_held` says so. That is how a build is brought up to date for classes an older rewrite
    /// made, which kept what it did not yet move.
    pub(super) fn drawn(
        classes: &Classes,
        is_kept_plain: &dyn Fn(&str) -> bool,
        is_held: &dyn Fn(&str, &(String, String)) -> bool,
    ) -> Self {
        let mut plan = Self::default();
        let eligible: Vec<(&String, &ClassFile)> = classes
            .iter()
            .filter(|(name, class)| is_eligible(name, class) && !is_kept_plain(name))
            .collect();
        for (name, class) in &eligible {
            let movable = |fields: Vec<(String, String)>| -> Vec<(String, String)> {
                fields
                    .into_iter()
                    .filter(|field| !is_held(name, field))
                    .collect()
            };
            plan.add_fields(
                name,
                movable(movable_fields(class)),
                &movable(movable_statics(class)),
            );
        }
        for (name, class) in &eligible {
            for method in &class.methods {
                // A method that is no shortcut is left as it is
                let _ = plan.add_shortcut(classes, name, method);
            }
        }
        plan
    }
}
