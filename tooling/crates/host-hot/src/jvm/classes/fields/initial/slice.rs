//! Finds the statement: the shortest run of instructions ending in the field's store that starts
//! with an empty stack, is entered only at its start, leaves only at its end and reads no local it
//! was not given.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::bytecode::class_file::{ClassFile, Item};
use crate::jvm::classes::fields::bytecode::frames::{self, Frame};
use crate::jvm::classes::fields::bytecode::instructions::{
    decode, opcodes, parameters, width, Code, Instruction,
};
use crate::jvm::classes::fields::initial::defaults::{defaults, Default};
use crate::jvm::classes::fields::initial::{is_store, Wanted};

/// The shorts of one `LocalVariableTable` entry.
const LOCAL_ENTRY: usize = 5;
/// What says that a statement reads a constructor parameter no field kept.
const NEEDS_PARAMETER: &str = "needs the constructor parameter";

/// The instructions that keep a parameter in a field.
const KEPT_PATTERN: usize = 3;

/// Where a parameter's value comes back from.
pub(super) enum Source {
    /// The field that kept it, read by the instruction that follows `aload_0`.
    Kept([u8; 3]),
    /// The default Kotlin gives it when a caller leaves it out.
    Default(Default),
}

/// A constructor parameter the statement reads, and how it is read back.
pub(super) struct Restored {
    pub(super) local: u16,
    pub(super) read: Source,
    pub(super) descriptor: String,
}

pub(in crate::jvm::classes::fields) struct Statement {
    pub(super) start: usize,
    pub(super) end: usize,
    pub(super) prologue: Vec<Restored>,
    /// The stack map of the whole constructor.
    pub(super) frames: Vec<Frame>,
}

pub(super) struct Constructor<'a> {
    pub(super) instructions: Vec<Instruction<'a>>,
    /// The depth of the stack before each instruction.
    pub(super) depths: Vec<usize>,
    pub(super) code: &'a Code,
    pub(super) frames: Vec<Frame>,
    /// Whether it is the class initializer, whose first local is not `this`.
    is_static: bool,
    /// The parameter in each local, with its type and the name it has in the sources.
    parameters: BTreeMap<u16, (String, String)>,
    /// The parameters a field keeps, with what reads each back.
    kept: BTreeMap<u16, [u8; 3]>,
    /// The defaults of the parameters no field keeps, by local.
    defaults: BTreeMap<u16, Default>,
}

fn unreadable() -> String {
    "has a constructor that cannot be read".to_owned()
}

/// The names a `LocalVariableTable` gives the locals that live from the start.
fn local_names(class: &ClassFile, code: &Code) -> BTreeMap<u16, String> {
    let table = class.attribute(&code.attributes, "LocalVariableTable");
    let Some(table) = table else {
        return BTreeMap::new();
    };
    let (pairs, _) = table.body.as_chunks::<2>();
    let shorts: Vec<u16> = pairs.iter().copied().map(u16::from_be_bytes).collect();
    let (entries, _) = shorts
        .get(1..)
        .unwrap_or_default()
        .as_chunks::<LOCAL_ENTRY>();
    entries
        .iter()
        .filter_map(|&[start, _, name, _, local]| {
            let is_from_start = start == 0;
            let name = class.pool.text(name)?.to_owned();
            is_from_start.then_some((local, name))
        })
        .collect()
}

fn parameter_locals(
    descriptor: &str,
    names: &BTreeMap<u16, String>,
) -> Option<BTreeMap<u16, (String, String)>> {
    let mut local = 1;
    let mut found = BTreeMap::new();
    for parameter in parameters(descriptor)?.0 {
        let name = names.get(&local).cloned();
        let name = name.unwrap_or_else(|| local.to_string());
        found.insert(local, (parameter.to_owned(), name));
        local += u16::try_from(width(parameter)).ok()?;
    }
    Some(found)
}

/// The parameters stored as they came: `aload_0`, a load of the local, then the store.
fn kept_parameters(
    wanted: &Wanted<'_>,
    instructions: &[Instruction<'_>],
) -> BTreeMap<u16, [u8; 3]> {
    if wanted.is_static {
        return BTreeMap::new();
    }
    let written: BTreeSet<u16> = instructions
        .iter()
        .filter_map(|found| found.locals().1)
        .collect();
    instructions
        .windows(KEPT_PATTERN)
        .filter_map(|window| {
            let [receiver, load, store] = window else {
                return None;
            };
            let local = load.locals().0?;
            let index = store.index()?;
            let is_kept = receiver.opcode == opcodes::ALOAD_0
                && !is_store(store, wanted.setter)
                && wanted.stores.contains(&index)
                && !written.contains(&local);
            let read = (wanted.kept)(index)?;
            is_kept.then_some((local, read))
        })
        .collect()
}

fn depths(
    wanted: &Wanted<'_>,
    instructions: &[Instruction<'_>],
    frames: &[Frame],
) -> Option<Vec<usize>> {
    let known: BTreeMap<usize, usize> = frames
        .iter()
        .map(|frame| {
            let slots = frame.stack.iter().map(|held| held.slots()).sum();
            (frame.offset, slots)
        })
        .collect();
    let mut depth = 0;
    instructions
        .iter()
        .map(|instruction| {
            let before = known.get(&instruction.offset).copied().unwrap_or(depth);
            depth = if instruction.is_terminal() {
                0
            } else {
                instruction.depth_after(before, &wanted.class.pool)?
            };
            Some(before)
        })
        .collect()
}

/// The instruction after the call that initializes `this`: the first constructor call that
/// matches no `new`.
pub(in crate::jvm::classes::fields) fn after_super(
    class: &ClassFile,
    instructions: &[Instruction<'_>],
) -> Option<usize> {
    let mut made = 0_usize;
    for (i_instruction, instruction) in instructions.iter().enumerate() {
        let is_new = instruction.opcode == opcodes::NEW;
        if is_new {
            made += 1;
        }
        let is_constructor = instruction.opcode == opcodes::INVOKESPECIAL
            && class
                .pool
                .reference(instruction.index()?)
                .is_some_and(|found| found.name == "<init>");
        if !is_constructor {
            continue;
        }
        let Some(left) = made.checked_sub(1) else {
            return Some(i_instruction + 1);
        };
        made = left;
    }
    None
}

/// Whether the statement names a member its class inherits: a nest mate may reach what the
/// class declares, and not what only a subclass may.
fn uses_inherited(class: &ClassFile, instructions: &[Instruction<'_>]) -> bool {
    let declared: BTreeSet<(&str, &str)> = class
        .fields
        .iter()
        .chain(&class.methods)
        .filter_map(|item| class.signature(item))
        .collect();
    instructions
        .iter()
        .filter(|found| (opcodes::GETSTATIC..opcodes::INVOKEDYNAMIC).contains(&found.opcode))
        .filter_map(|found| class.pool.reference(found.index()?))
        .any(|used| {
            Some(used.owner) == class.name() && !declared.contains(&(used.name, used.descriptor))
        })
}

/// Whether a local stored before the instruction at `from` is read from there on, which makes both
/// sides one statement: the array of a `vararg` call is filled one element at a time, with an
/// empty stack between them.
fn carries_local(instructions: &[Instruction<'_>], from: usize) -> bool {
    let (done, rest) = instructions.split_at_checked(from).unwrap_or_default();
    let written: BTreeSet<u16> = done.iter().filter_map(|found| found.locals().1).collect();
    rest.iter()
        .filter_map(|found| found.locals().0)
        .any(|local| written.contains(&local))
}

impl Constructor<'_> {
    /// Whether anything jumps into the middle of the statement, or out of it.
    fn check_jumps(&self, start: usize, end: usize) -> Result<(), String> {
        for instruction in &self.instructions {
            let is_inside = (start..end).contains(&instruction.offset);
            for target in instruction.targets().ok_or_else(unreadable)? {
                let is_wrong = if is_inside {
                    !(start..=end).contains(&target)
                } else {
                    let is_into = target > start && target < end;
                    // A jump over the statement, or back over it, makes it conditional or repeated
                    let is_skipping = instruction.offset < start && target >= end;
                    let is_repeating = instruction.offset >= end && target <= start;
                    is_into || is_skipping || is_repeating
                };
                if is_wrong {
                    return Err("is set in a branch or loop with other statements".to_owned());
                }
            }
        }
        for handler in &self.code.handlers {
            let [from, to, target] = [handler.start, handler.end, handler.target].map(usize::from);
            let is_inside = from >= start && to <= end && (start..end).contains(&target);
            let is_outside = (to <= start || from >= end) && !(start..end).contains(&target);
            let is_partly_inside = !is_inside && !is_outside;
            if is_partly_inside {
                return Err("is set inside a try with other statements".to_owned());
            }
        }
        Ok(())
    }

    /// How a parameter's value comes back: the field that kept it, or else its default.
    fn restore(&self, local: u16, descriptor: &str, name: &str) -> Result<Restored, String> {
        let kept = self.kept.get(&local).copied().map(Source::Kept);
        let default = || self.defaults.get(&local).cloned().map(Source::Default);
        let read = kept.or_else(default).ok_or_else(|| {
            format!("{NEEDS_PARAMETER} {name}, which no field kept and whose default reads other values")
        })?;
        Ok(Restored {
            local,
            read,
            descriptor: descriptor.to_owned(),
        })
    }

    /// The parameters the instructions read, which must all be kept or have a default.
    pub(super) fn restored(
        &self,
        instructions: &[Instruction<'_>],
    ) -> Result<Vec<Restored>, String> {
        let mut written = BTreeSet::new();
        let mut needed = BTreeMap::new();
        for instruction in instructions {
            let (read, write) = instruction.locals();
            let missing = read.filter(|local| {
                let is_this = *local == 0 && !self.is_static;
                !is_this && !written.contains(local)
            });
            written.extend(write);
            let Some(local) = missing else {
                continue;
            };
            let Some((descriptor, name)) = self.parameters.get(&local) else {
                return Err("uses a local variable of its constructor".to_owned());
            };
            let restored = self.restore(local, descriptor, name)?;
            if let Source::Default(default) = &restored.read {
                for &read in &default.reads {
                    let (descriptor, name) = self.parameters.get(&read).ok_or_else(unreadable)?;
                    let earlier = self.restore(read, descriptor, name)?;
                    let is_chained =
                        matches!(&earlier.read, Source::Default(inner) if !inner.reads.is_empty());
                    if is_chained {
                        return Err(format!(
                            "{NEEDS_PARAMETER} {name}, whose default reads another"
                        ));
                    }
                    needed.insert(read, earlier);
                }
            }
            needed.insert(local, restored);
        }
        Ok(needed.into_values().collect())
    }

    /// Whether a statement that was widened past an empty stack takes in more than what sets up
    /// its locals.
    fn has_other_statement(&self, instructions: &[Instruction<'_>], first: usize) -> bool {
        instructions
            .iter()
            .zip(instructions.iter().skip(1))
            .zip(self.depths.iter().skip(first + 1))
            .enumerate()
            .any(|(i_before, ((before, after), depth))| {
                let is_jumped_to = self.frames.iter().any(|frame| frame.offset == after.offset);
                let is_setup = before.locals().1.is_some() || before.is_terminal();
                let is_inside = || carries_local(instructions, i_before + 1);
                *depth == 0 && !is_setup && !is_jumped_to && !is_inside()
            })
    }

    fn check(&self, wanted: &Wanted<'_>, first: usize, site: usize) -> Result<Statement, String> {
        let instructions = self.instructions.get(first..=site).ok_or_else(unreadable)?;
        let ends = instructions.first().zip(instructions.last());
        let (head, last) = ends.ok_or_else(unreadable)?;
        let (start, end) = (head.offset, last.end());
        let is_shared = instructions
            .iter()
            .rev()
            .skip(1)
            .any(|found| wanted.stores.iter().any(|&index| is_store(found, index)));
        if is_shared {
            return Err("is set together with another field".to_owned());
        }
        if uses_inherited(wanted.class, instructions) {
            return Err("uses a member its class inherits".to_owned());
        }
        if self.has_other_statement(instructions, first) {
            return Err("is set in a block with other statements".to_owned());
        }
        self.check_jumps(start, end)?;
        Ok(Statement {
            start,
            end,
            prologue: self.restored(instructions)?,
            frames: self.frames.clone(),
        })
    }
}

/// The frames of a constructor.
fn stack_map(wanted: &Wanted<'_>, descriptor: &str, code: &Code) -> Option<Vec<Frame>> {
    let Some(table) = wanted.class.attribute(&code.attributes, "StackMapTable") else {
        return Some(Vec::new());
    };
    // Only the count of the first locals matters, so any class index stands for a parameter's
    let start = frames::initial(descriptor, &|_| Some(wanted.class.this))?;
    frames::read(&table.body, &start)
}

/// What `method` does, read as far as moving a statement needs.
pub(super) fn constructor_of<'a>(
    wanted: &Wanted<'_>,
    method: &Item,
    code: &'a Code,
) -> Result<Constructor<'a>, String> {
    let (_, descriptor) = wanted.class.signature(method).ok_or_else(unreadable)?;
    let instructions = decode(&code.bytes).ok_or_else(unreadable)?;
    let frames = stack_map(wanted, descriptor, code).ok_or_else(unreadable)?;
    let names = local_names(wanted.class, code);
    Ok(Constructor {
        depths: depths(wanted, &instructions, &frames).ok_or_else(unreadable)?,
        kept: kept_parameters(wanted, &instructions),
        parameters: parameter_locals(descriptor, &names).ok_or_else(unreadable)?,
        defaults: if wanted.is_static {
            BTreeMap::new()
        } else {
            defaults(wanted.class, descriptor)
        },
        is_static: wanted.is_static,
        instructions,
        code,
        frames,
    })
}

/// The statement of `method` that stores the field.
pub(super) fn statement(
    wanted: &Wanted<'_>,
    method: &Item,
    code: &Code,
) -> Result<Statement, String> {
    let constructor = constructor_of(wanted, method, code)?;
    let site = constructor
        .instructions
        .iter()
        .position(|found| is_store(found, wanted.setter))
        .ok_or_else(unreadable)?;
    // A class initializer has no `super()` to follow
    let first = if wanted.is_static {
        0
    } else {
        after_super(wanted.class, &constructor.instructions).ok_or_else(unreadable)?
    };
    let mut reason = None;
    for i_start in (first..=site).rev() {
        let is_mid_statement = constructor.depths.get(i_start) != Some(&0);
        if is_mid_statement {
            continue;
        }
        match constructor.check(wanted, i_start, site) {
            Ok(found) => return Ok(found),
            Err(why) => {
                reason.get_or_insert(why);
            }
        }
    }
    Err(reason.unwrap_or_else(unreadable))
}
