//! The development-only rewrite that lets a field be added, removed or retyped on a living
//! object. Every private instance field leaves its class for one state field, and each
//! `getfield`/`putfield` becomes a call of the same size and stack effect, so no jump and no stack
//! map moves. To the JVM the class keeps its shape whatever the sources declare.

mod bytecode;
mod delegated;
mod enums;
mod family;
mod groups;
mod initial;
mod initializer;
mod life;
mod methods;
mod names;
mod plan;
mod redirect;
mod synth;

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::bytecode::class_file::ClassFile;
use crate::jvm::classes::fields::plan::{Classes, Key, Plan};
use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::parse;

pub(super) use delegated::is_derived;
pub(super) use family::Families;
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
    /// The classes, as `p/C`, whose living objects the build gives a statement or a field.
    pub(crate) wake: Vec<String>,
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

/// Gives each class of a built jar the field order and the constants of its running one, for a
/// run that rewrites nothing else.
pub(super) fn keep_constants(entries: &mut Entries, running: &Entries) {
    for (entry, bytes) in entries {
        let Some(running) = running.get(entry).filter(|found| *found != bytes) else {
            continue;
        };
        let pair = ClassFile::read(bytes).zip(ClassFile::read(running));
        let Some((mut class, running)) = pair else {
            continue;
        };
        let is_changed = bytecode::constants::keep_running(&mut class, &running);
        if let Some(written) = is_changed.then(|| class.write()).flatten() {
            *bytes = written;
        }
    }
}

/// The names of a class file's fields, in the order it lists them.
#[cfg(test)]
pub(super) fn field_names(bytes: &[u8]) -> Vec<String> {
    let class = ClassFile::read(bytes);
    let names = class.iter().flat_map(|class| {
        let fields = class.fields.iter();
        fields.filter_map(|field| Some(class.signature(field)?.0.to_owned()))
    });
    names.collect()
}

/// Rewrites a built jar for a JVM that runs `running`, which is empty when none does yet. The
/// classes of `running` that are not rewritten stay as they are built.
pub(crate) fn rewrite(built: &Entries, running_entries: &Entries) -> Rewritten {
    let built = &delegated::versioned(built);
    let running = Running::read_from(running_entries);
    let mut classes = read_classes(built);
    let plan = Plan::drawn(
        &classes,
        &|name| running.plain.contains(name),
        &|owner, field| running.holds(owner, field),
    );
    let grown = enums::grown(&classes, running_entries);
    let mut changed = BTreeSet::new();
    for (name, class) in &mut classes {
        let is_reading_added = redirect::redirect(class, &grown.uses);
        let is_redirect_redirect_class = redirect::redirect(class, &plan) || is_reading_added;
        if is_redirect_redirect_class {
            changed.insert(name.clone());
        }
    }
    let shortcuts = plan.calls.keys().cloned().collect();
    let contributed = crate::jvm::classes::hold::rename::contributed(built);
    let moves = methods::Moves::planned(&classes, built, running_entries, &shortcuts, &contributed);
    for (name, class) in &mut classes {
        if moves.redirect(class) {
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
        entries: running_entries,
    };
    let mut tracked = BTreeSet::new();
    for (name, class) in &mut classes {
        let is_reporting =
            plan.classes.contains_key(name) && context.finish(name, class, &mut result);
        if is_reporting {
            tracked.insert(name.clone());
        }
    }
    changed.extend(moves.apply(&mut classes, &mut result));
    changed.extend(grown.apply(&mut classes, &mut result));
    for (name, class) in &mut classes {
        let running = running_entries.get(&format!("{name}.class"));
        let Some(running) = running.and_then(|bytes| ClassFile::read(bytes)) else {
            continue;
        };
        let is_initializer_matched = initializer::match_running(class, &running);
        let are_fields_matched = bytecode::constants::keep_running(class, &running);
        let is_visibility_kept = bytecode::constants::keep_visibility(class, &running);
        let is_matched = is_initializer_matched || are_fields_matched || is_visibility_kept;
        if is_matched {
            changed.insert(name.clone());
        }
    }
    // Last: what reads a constructor above reads it as the sources have it
    for (name, class) in &mut classes {
        if tracked.contains(name) {
            life::report_births(class, name);
        }
    }
    for (name, class) in &classes {
        let is_written = plan.classes.contains_key(name) || changed.contains(name);
        if let Some(bytes) = is_written.then(|| class.write()).flatten() {
            result.entries.insert(format!("{name}.class"), bytes);
        }
    }
    context.write_delegates(&classes, &mut result);
    grown.renew_tables(built, running_entries, &mut result.entries);
    result
}

#[cfg(test)]
mod tests;
