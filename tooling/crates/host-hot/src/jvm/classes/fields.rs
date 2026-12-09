//! The development-only rewrite that lets a field be added, removed or retyped on a living
//! object. Every private instance field leaves its class for one state field, and each
//! `getfield`/`putfield` becomes a call of the same size and stack effect, so no jump and no stack
//! map moves. To the JVM the class keeps its shape whatever the sources declare.

mod class_file;
mod constants;
mod frames;
mod groups;
mod initial;
mod initializer;
mod instructions;
mod methods;
mod names;
mod plan;
mod redirect;
mod synth;

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::class_file::ClassFile;
use crate::jvm::classes::fields::plan::{Classes, Key, Plan};
use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::parse;

pub(super) use names::{GENERATED_MARK, STATE_FIELD};

/// The field list the rewrite leaves on a class, as `parse` reads it.
pub(super) const FIELDS_ATTRIBUTE: &str = names::FIELDS_ATTRIBUTE;

/// A method a class gained that the platform calls. The platform reaches the class's own method
/// through the method it overrides, which the runtime changes to ask for `side` first.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct PlatformOverride {
    /// The class that has the method now, as `p/C`.
    pub(crate) root: String,
    pub(crate) name: String,
    pub(crate) descriptor: String,
    /// The generated class whose `call` runs the method's body for a receiver of `root`.
    pub(crate) side: String,
    pub(crate) side_descriptor: String,
}

impl PlatformOverride {
    /// The line the runtime reads: the five parts, the classes by their dotted names.
    pub(crate) fn line(&self) -> String {
        let (root, side) = (self.root.replace('/', "."), self.side.replace('/', "."));
        format!(
            "{root}	{}	{}	{side}	{}",
            self.name, self.descriptor, self.side_descriptor
        )
    }
}

#[derive(Debug, Default)]
pub(crate) struct Rewritten {
    pub(crate) entries: Entries,
    /// The classes whose living objects cannot take a field the build adds, by `p/C`, with why.
    pub(crate) blocked: BTreeMap<String, String>,
    /// What a developer should know of when a new value is made.
    pub(crate) notes: Vec<String>,
    /// The methods the platform calls that classes gained.
    pub(crate) platform: Vec<PlatformOverride>,
}

/// What the running classes say of their fields: for each rewritten one the fields it declares,
/// each with whether some living object may not have it.
struct Running {
    fields: BTreeMap<String, BTreeMap<(String, String), bool>>,
    plain: BTreeSet<String>,
    /// The fields each rewritten class still holds itself: a build of an older rewrite left
    /// them, and a field the JVM has cannot be taken out of its class.
    held: BTreeMap<String, BTreeSet<(String, String)>>,
}

impl Running {
    fn read_from(running: &Entries) -> Self {
        let mut fields = BTreeMap::new();
        let mut plain = BTreeSet::new();
        let mut held = BTreeMap::new();
        for (entry, bytes) in running {
            let found = class_name(entry).zip(parse(bytes));
            let Some((name, class)) = found else {
                continue;
            };
            match class.declared {
                Some(declared) => {
                    let declared = declared
                        .into_iter()
                        .map(|(member, is_late)| ((member.name, member.descriptor), is_late))
                        .collect();
                    fields.insert(name.to_owned(), declared);
                    held.insert(name.to_owned(), physical_fields(bytes));
                }
                None => {
                    plain.insert(name.to_owned());
                }
            }
        }
        Self {
            fields,
            plain,
            held,
        }
    }

    /// Whether the running class has the field itself.
    fn holds(&self, owner: &str, field: &(String, String)) -> bool {
        self.held
            .get(owner)
            .is_some_and(|fields| fields.contains(field))
    }

    /// Whether an object that lives may have been made without the field.
    fn is_late(&self, key: &Key) -> bool {
        let (owner, name, descriptor) = key;
        self.fields.get(owner).is_some_and(|declared| {
            let found = declared.get(&(name.clone(), descriptor.clone()));
            found.copied().unwrap_or(true)
        })
    }
}

/// The fields a class file declares, by name and descriptor.
fn physical_fields(bytes: &[u8]) -> BTreeSet<(String, String)> {
    let Some(class) = ClassFile::read(bytes) else {
        return BTreeSet::new();
    };
    class
        .fields
        .iter()
        .filter_map(|field| class.signature(field))
        .map(|(name, descriptor)| (name.to_owned(), descriptor.to_owned()))
        .collect()
}

fn read_classes(entries: &Entries) -> Classes {
    entries
        .iter()
        .filter_map(|(entry, bytes)| {
            let name = class_name(entry)?;
            Some((name.to_owned(), ClassFile::read(bytes)?))
        })
        .collect()
}

/// Rewrites a built jar for a JVM that runs `running`, which is empty when none does yet. The
/// classes of `running` that are not rewritten stay as they are built.
pub(crate) fn rewrite(built: &Entries, running_entries: &Entries) -> Rewritten {
    let running = Running::read_from(running_entries);
    let mut classes = read_classes(built);
    let plan = Plan::drawn(
        &classes,
        &|name| running.plain.contains(name),
        &|owner, field| running.holds(owner, field),
    );
    let mut read = BTreeSet::new();
    let mut changed = BTreeSet::new();
    for (name, class) in &mut classes {
        let found = redirect::redirect(class, &plan);
        if found.is_changed {
            changed.insert(name.clone());
        }
        read.extend(found.read);
    }
    let shortcuts = plan.calls.keys().cloned().collect();
    let contributed = crate::jvm::classes::hold::rename::contributed(built);
    let moves = methods::Moves::planned(&classes, built, running_entries, &shortcuts, &contributed);
    for (name, class) in &mut classes {
        if moves.redirect(class) {
            changed.insert(name.clone());
        }
    }
    for (name, class) in &mut classes {
        let running = running_entries.get(&format!("{name}.class"));
        let Some(running) = running.and_then(|bytes| ClassFile::read(bytes)) else {
            continue;
        };
        if constants::leave_out_added(class, &running) {
            changed.insert(name.clone());
        }
    }
    let mut result = Rewritten {
        entries: built.clone(),
        ..Rewritten::default()
    };
    let context = redirect::Context {
        plan: &plan,
        running: &running,
        read: &read,
        entries: running_entries,
    };
    for (name, class) in &mut classes {
        if plan.classes.contains_key(name) {
            context.finish(name, class, &mut result);
        }
    }
    changed.extend(moves.apply(&mut classes, &mut result));
    for (name, class) in &mut classes {
        let running = running_entries.get(&format!("{name}.class"));
        let running = running.and_then(|bytes| ClassFile::read(bytes));
        let is_matched = running.is_some_and(|running| initializer::match_running(class, &running));
        if is_matched {
            changed.insert(name.clone());
        }
    }
    for (name, class) in &classes {
        let is_written = plan.classes.contains_key(name) || changed.contains(name);
        if let Some(bytes) = is_written.then(|| class.write()).flatten() {
            result.entries.insert(format!("{name}.class"), bytes);
        }
    }
    context.write_delegates(&classes, &mut result);
    result
}

#[cfg(test)]
mod tests;
