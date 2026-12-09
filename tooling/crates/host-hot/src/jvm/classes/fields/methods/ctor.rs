//! Lets a class that runs gain a constructor. The JVM cannot add one, so an object of a new
//! constructor is made another way: the sites that call it (`new C; dup; ..; invokespecial`) call
//! a factory instead, which makes the object without any constructor of `C` (the runtime,
//! `HotConstructors`, starts it through the superclass's constructor), then runs the rest of the
//! new constructor on it. Objects that live keep their class, so they stay valid as they are.

mod make;

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::class_file::{ClassFile, Reference};
use crate::jvm::classes::fields::frames;
use crate::jvm::classes::fields::initial::code_of;
use crate::jvm::classes::fields::instructions::{
    decode, opcodes, parameters, width, Code, Instruction,
};
use crate::jvm::classes::fields::methods::index::Declared;
use crate::jvm::classes::fields::methods::replace_call;
use crate::jvm::classes::fields::names;
use crate::jvm::classes::fields::plan::Classes;
use crate::jvm::classes::parse::{ACC_ABSTRACT, ACC_INTERFACE};

pub(super) use make::write;

pub(super) const INITIALIZER: &str = "<init>";
/// The one method of a factory class.
const MAKE: &str = "make";
const ACC_ENUM: u16 = 0x4000;
/// The bytes of a `new` and of an `invokespecial`.
const NEW_LENGTH: usize = 3;
const CALL_LENGTH: usize = 3;
/// A local is addressed by one byte here, and the generated code needs a few beyond the
/// parameters.
const LOCALS_LIMIT: usize = 200;

/// A constructor of a class that runs which the running class lacks, by the owner and the
/// descriptor.
pub(super) type Ctors = BTreeMap<(String, String), Ctor>;

#[derive(Debug, Clone)]
pub(super) struct Ctor {
    pub(super) owner: String,
    pub(super) descriptor: String,
    pub(super) started: Started,
}

/// How a constructor starts its object.
#[derive(Debug, Clone)]
pub(super) enum Started {
    /// Through the constructor of the superclass that has the descriptor.
    Parent(String),
    /// Through another constructor of the class, by its descriptor: it makes the whole object.
    /// `factory` is that of the constructor when it is new too.
    This {
        descriptor: String,
        factory: Option<String>,
    },
}

impl Started {
    /// The descriptor of the constructor the object is started through.
    pub(super) fn descriptor(&self) -> &str {
        match self {
            Self::Parent(descriptor) | Self::This { descriptor, .. } => descriptor,
        }
    }
}

impl Ctor {
    /// The generated class the construction sites call.
    pub(super) fn factory(&self) -> String {
        names::moved(&self.owner, 'n', "new", &self.descriptor)
    }

    /// What its `make` takes: two nulls, which stand for the `new` and the `dup` it replaces,
    /// then the arguments.
    pub(super) fn factory_descriptor(&self) -> Option<String> {
        let (taken, _) = parameters(&self.descriptor)?;
        let object = "Ljava/lang/Object;";
        Some(format!(
            "({object}{object}{})L{};",
            taken.concat(),
            self.owner
        ))
    }

    /// The class that computes the arguments of the superclass's constructor.
    pub(super) fn arguments_side(&self) -> String {
        names::moved(&self.owner, 'a', "args", &self.descriptor)
    }

    /// The class that runs what the constructor does once the object is started.
    pub(super) fn rest_side(&self) -> String {
        names::moved(&self.owner, 't', "rest", &self.descriptor)
    }
}

/// Where the code of a constructor starts the object: the `aload_0` that begins the call of the
/// superclass's constructor, and the call.
#[derive(Debug, Clone)]
pub(super) struct Layout {
    pub(super) receiver: usize,
    pub(super) call: usize,
    pub(super) call_end: usize,
    /// Whether the call is of another constructor of the class.
    pub(super) is_delegating: bool,
    pub(super) parent_descriptor: String,
}

/// Reads where `code` of a constructor of `class` calls the superclass's constructor; nothing
/// when that cannot be moved: it calls another constructor of the class, or has a branch, a
/// handler or a stack map frame before the call.
pub(super) fn layout(class: &ClassFile, code: &Code, descriptor: &str) -> Option<Layout> {
    let instructions = decode(&code.bytes)?;
    let mut depths = Vec::with_capacity(instructions.len());
    let (mut depth, mut open) = (0, 0_usize);
    let mut position = None;
    for (i, instruction) in instructions.iter().enumerate() {
        let is_branching = instruction
            .targets()
            .is_none_or(|targets| !targets.is_empty());
        let is_stuck = is_branching || instruction.is_terminal();
        if is_stuck {
            return None;
        }
        depths.push(depth);
        match instruction.opcode {
            opcodes::NEW => open += 1,
            opcodes::INVOKESPECIAL => {
                let called = class.pool.reference(instruction.index()?)?;
                let is_initializer = called.name == INITIALIZER;
                if is_initializer {
                    let is_outermost = open == 0;
                    if is_outermost {
                        position = Some(i);
                        break;
                    }
                    open -= 1;
                }
            }
            _ => {}
        }
        depth = instruction.depth_after(depth, &class.pool)?;
    }
    let call = instructions.get(position?)?;
    let called = class.pool.reference(call.index()?)?;
    let parent = class.pool.class(class.parent)?;
    let is_delegating = class.name() == Some(called.owner);
    let is_unrelated = called.owner != parent && !is_delegating;
    if is_unrelated {
        return None;
    }
    let taken: usize = parameters(called.descriptor)?
        .0
        .into_iter()
        .map(width)
        .sum();
    let before = *depths.get(position?)?;
    let is_empty_below = before == taken + 1;
    let receiver = instructions
        .iter()
        .zip(&depths)
        .take(position?)
        .rfind(|(found, place)| found.opcode == opcodes::ALOAD_0 && **place == 0)
        .map(|(found, _)| found.offset)
        .filter(|_| is_empty_below)?;
    let layout = Layout {
        receiver,
        call: call.offset,
        call_end: call.end(),
        is_delegating,
        parent_descriptor: called.descriptor.to_owned(),
    };
    is_frameless_until(class, code, descriptor, layout.call_end).then_some(layout)
}

/// Whether no stack map frame or handler starts before `end`.
fn is_frameless_until(class: &ClassFile, code: &Code, descriptor: &str, end: usize) -> bool {
    let has_handler = code
        .handlers
        .iter()
        .any(|handler| usize::from(handler.start) < end);
    if has_handler {
        return false;
    }
    let Some(table) = class.attribute(&code.attributes, "StackMapTable") else {
        return true;
    };
    let read = frames::initial(descriptor, &|_| Some(class.this))
        .and_then(|start| frames::read(&table.body, &start));
    read.is_some_and(|found| found.iter().all(|frame| frame.offset >= end))
}

/// One `new C; dup; ..; invokespecial C.<init>` of a method.
#[derive(Debug)]
struct Construction {
    new: usize,
    call: usize,
    owner: String,
    descriptor: String,
}

/// What a method constructs, and the constructors it calls on an object it did not make.
#[derive(Debug, Default)]
struct Scan {
    made: Vec<Construction>,
    /// With the offset of the call.
    unpaired: Vec<((String, String), usize)>,
}

fn is_dup_after(instructions: &[Instruction<'_>], place: usize) -> bool {
    instructions
        .get(place + 1)
        .is_some_and(|next| next.opcode == opcodes::DUP)
}

fn scan(class: &ClassFile, code: &Code) -> Option<Scan> {
    let instructions = decode(&code.bytes)?;
    let mut found = Scan::default();
    let mut open: Vec<(usize, String, bool)> = Vec::new();
    for (i, instruction) in instructions.iter().enumerate() {
        match instruction.opcode {
            opcodes::NEW => {
                let name = class.pool.class(instruction.index()?)?;
                open.push((
                    instruction.offset,
                    name.to_owned(),
                    is_dup_after(&instructions, i),
                ));
            }
            opcodes::INVOKESPECIAL => {
                let called = class.pool.reference(instruction.index()?)?;
                let is_other = called.name != INITIALIZER;
                if is_other {
                    continue;
                }
                let key = (called.owner.to_owned(), called.descriptor.to_owned());
                match open.pop() {
                    Some((new, name, true)) if name == called.owner => {
                        found.made.push(Construction {
                            new,
                            call: instruction.offset,
                            owner: key.0,
                            descriptor: key.1,
                        });
                    }
                    _ => found.unpaired.push((key, instruction.offset)),
                }
            }
            _ => {}
        }
    }
    Some(found)
}

/// The constructors called other than at a `new` that can be sent to a factory.
#[derive(Debug, Default)]
struct Calls {
    /// By another class, or on an object some other way made.
    external: BTreeSet<(String, String)>,
    /// A constructor calling another of its class, as the owner, the caller and the called.
    delegations: Vec<(String, String, String)>,
}

fn calls_in(classes: &Classes) -> Calls {
    let mut found = Calls::default();
    for (owner, class) in classes {
        for method in &class.methods {
            let Some(code) = code_of(class, method) else {
                continue;
            };
            let Some(scanned) = scan(class, &code) else {
                continue;
            };
            let signature = class.signature(method);
            let laid = signature
                .filter(|(name, _)| *name == INITIALIZER)
                .and_then(|(_, descriptor)| layout(class, &code, descriptor));
            for (key, offset) in scanned.unpaired {
                let delegating = laid
                    .as_ref()
                    .filter(|laid| laid.is_delegating && laid.call == offset)
                    .zip(signature);
                match delegating {
                    Some((_, (_, from))) if key.0 == *owner => {
                        found
                            .delegations
                            .push((owner.clone(), from.to_owned(), key.1));
                    }
                    _ => {
                        found.external.insert(key);
                    }
                }
            }
        }
    }
    found
}

/// The constructors of `built` that `running` has no slot for and that can be made through a
/// factory. `contributed` are the classes the platform makes itself, by the outermost class: it
/// asks for the constructor by its descriptor, so those are made again under a new name.
pub(super) fn plan(
    classes: &Classes,
    running: &BTreeMap<String, Declared>,
    contributed: &BTreeSet<String>,
) -> Ctors {
    let calls = calls_in(classes);
    let mut found = Ctors::new();
    for (owner, before) in running {
        let Some(class) = classes.get(owner) else {
            continue;
        };
        let outermost = owner
            .split_once('$')
            .map_or(owner.as_str(), |(outer, _)| outer);
        let is_made_by_platform = contributed.contains(outermost);
        let is_constructible = class.access & (ACC_INTERFACE | ACC_ABSTRACT | ACC_ENUM) == 0;
        let is_skipped = is_made_by_platform || !is_constructible;
        if is_skipped {
            continue;
        }
        for method in &class.methods {
            let Some((name, descriptor)) = class.signature(method) else {
                continue;
            };
            let key = (name.to_owned(), descriptor.to_owned());
            let is_constructor = name == INITIALIZER;
            let is_new = is_constructor && !before.methods.contains_key(&key);
            let is_called_otherwise = calls.external.contains(&(owner.clone(), key.1.clone()));
            let is_skipped = !is_new || is_called_otherwise;
            if is_skipped {
                continue;
            }
            let ctor =
                code_of(class, method).and_then(|code| ctor_of(class, &code, owner, descriptor));
            if let Some(ctor) = ctor {
                found.insert((owner.clone(), key.1), ctor);
            }
        }
    }
    settle_delegations(&mut found, &calls.delegations);
    found
}

/// A constructor that is called by one the class keeps as it is stays a real one: that caller
/// cannot be sent anywhere. Those that remain are given the factory of the constructor they call.
fn settle_delegations(found: &mut Ctors, delegations: &[(String, String, String)]) {
    loop {
        let stuck = delegations.iter().find(|(owner, from, to)| {
            let is_called = found.contains_key(&(owner.clone(), to.clone()));
            is_called && !found.contains_key(&(owner.clone(), from.clone()))
        });
        let Some((owner, _, to)) = stuck else {
            break;
        };
        found.remove(&(owner.clone(), to.clone()));
    }
    let factories: BTreeMap<(String, String), String> = found
        .iter()
        .map(|(key, ctor)| (key.clone(), ctor.factory()))
        .collect();
    for (owner, from, to) in delegations {
        let Some(ctor) = found.get_mut(&(owner.clone(), from.clone())) else {
            continue;
        };
        let factory = factories.get(&(owner.clone(), to.clone())).cloned();
        ctor.started = Started::This {
            descriptor: to.clone(),
            factory,
        };
    }
}

fn ctor_of(class: &ClassFile, code: &Code, owner: &str, descriptor: &str) -> Option<Ctor> {
    let laid = layout(class, code, descriptor)?;
    let taken: usize = parameters(descriptor)?.0.into_iter().map(width).sum();
    let is_addressable = taken < LOCALS_LIMIT && usize::from(code.max_locals) < LOCALS_LIMIT;
    is_addressable.then(|| Ctor {
        owner: owner.to_owned(),
        descriptor: descriptor.to_owned(),
        started: Started::Parent(laid.parent_descriptor),
    })
}

/// Sends the construction sites of `class` to the factories, in place: the `new` becomes a null,
/// the `dup` stays and the call becomes the factory's, so no length, jump or frame moves but for
/// the type those frames hold of the object not yet made.
pub(super) fn redirect(class: &mut ClassFile, i_method: usize, ctors: &Ctors) -> Option<bool> {
    let method = class.methods.get(i_method)?;
    let mut code = code_of(class, method)?;
    let scanned = scan(class, &code)?;
    let sites: Vec<(Construction, &Ctor)> = scanned
        .made
        .into_iter()
        .filter_map(|made| {
            let ctor = ctors.get(&(made.owner.clone(), made.descriptor.clone()))?;
            Some((made, ctor))
        })
        .collect();
    if sites.is_empty() {
        return Some(false);
    }
    let mut news = Vec::new();
    for (made, ctor) in &sites {
        let factory = ctor.factory();
        let descriptor = ctor.factory_descriptor()?;
        let target = Reference {
            owner: &factory,
            name: MAKE,
            descriptor: &descriptor,
        };
        let null = code.bytes.get_mut(made.new..made.new + NEW_LENGTH)?;
        null.copy_from_slice(&[opcodes::ACONST_NULL, opcodes::NOP, opcodes::NOP]);
        replace_call(class, &mut code.bytes, (made.call, CALL_LENGTH), target)?;
        news.push(u16::try_from(made.new).ok()?);
    }
    let table = class
        .attribute(&code.attributes, "StackMapTable")
        .map(|found| found.body.clone());
    if let Some(body) = table {
        let nulled = frames::nulled(&body, &news)?;
        let name = class.pool.add_text("StackMapTable")?;
        code.attributes
            .iter_mut()
            .find(|found| found.name == name)?
            .body = nulled;
    }
    let body = code.write()?;
    let name = class.pool.add_text("Code")?;
    let method = class.methods.get_mut(i_method)?;
    method
        .attributes
        .iter_mut()
        .find(|found| found.name == name)?
        .body = body;
    Some(true)
}
