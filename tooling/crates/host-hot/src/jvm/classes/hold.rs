//! Splits a rebuilt jar into what the running JVM takes, what it takes under a new name and what
//! waits for its restart. The JVM is never asked to reshape a class: enhanced redefinition has
//! crashed the IDE.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::anonymous::align;
use crate::jvm::classes::fields::{PlatformOverride, GENERATED_MARK};
use crate::jvm::classes::hold::rename::{contributed, dotted, lost_state, restarted, versioned};
use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::behaviour::behaviour;
use crate::jvm::classes::parse::{
    parse, Class, Member, ACC_ABSTRACT, ACC_INTERFACE, ACC_PRIVATE, ACC_PROTECTED, ACC_PUBLIC,
    ACC_STATIC,
};
use crate::jvm::classes::version::{current_renames, source_name, Renames};

/// The flags a caller's instruction depends on.
const LINKAGE: u16 = ACC_PUBLIC | ACC_PRIVATE | ACC_PROTECTED | ACC_STATIC | ACC_ABSTRACT;

#[derive(Debug)]
pub(crate) struct Split {
    /// The rebuilt jar with each held class as the JVM runs it now.
    pub(crate) merged: Entries,
    /// The classes that wait for a restart, by dotted name, with why.
    pub(crate) held: BTreeMap<String, String>,
    /// How many new or changed classes the merged jar brings.
    pub(crate) swapped: usize,
    /// The classes that come under a new name, by dotted name, each with that name: what holds an
    /// instance of one is made again.
    pub(crate) renewed: BTreeMap<String, String>,
    /// What a developer should know of the values new fields get.
    pub(crate) notes: Vec<String>,
    /// The methods classes gained that the platform calls: the runtime makes the platform ask for
    /// them.
    pub(crate) platform: Vec<PlatformOverride>,
    /// The classes whose living objects the build gives something, by dotted name: the runtime
    /// wakes them once the JVM has taken the classes.
    pub(crate) wake: Vec<String>,
}

fn simple(name: &str) -> &str {
    name.rsplit('/').next().unwrap_or(name)
}

fn classes_of(entries: &Entries) -> BTreeMap<&str, Class> {
    entries
        .iter()
        .filter_map(|(entry, bytes)| Some((class_name(entry)?, parse(bytes)?)))
        .collect()
}

fn supertypes(class: &Class) -> impl Iterator<Item = &String> {
    class.shape.interfaces.iter().chain(&class.shape.parent)
}

/// How a class differs from the running one in a way redefinition refuses.
fn reshaped(running: &Class, built: &Class) -> Option<String> {
    let (old, new) = (&running.shape, &built.shape);
    let is_same_shape = old == new;
    if is_same_shape {
        return None;
    }
    let described = |verb: &str, member: &Member| {
        let is_method = member.descriptor.starts_with('(');
        let kind = if is_method { "method" } else { "field" };
        format!("{verb} {kind} {}", member.name)
    };
    if let Some(added) = new
        .members
        .keys()
        .find(|key| !old.members.contains_key(key))
    {
        return Some(described("adds", added));
    }
    if let Some(gone) = old
        .members
        .keys()
        .find(|key| !new.members.contains_key(key))
    {
        return Some(described("removes", gone));
    }
    let has_other_modifiers = old.members != new.members;
    if has_other_modifiers {
        return Some("changes the modifiers of a member".to_owned());
    }
    let has_other_hierarchy = old.parent != new.parent || old.interfaces != new.interfaces;
    if has_other_hierarchy {
        return Some("changes what it extends or implements".to_owned());
    }
    let changed_attribute = old
        .fixed
        .keys()
        .chain(new.fixed.keys())
        .find(|name| old.fixed.get(*name) != new.fixed.get(*name));
    if let Some(name) = changed_attribute {
        return Some(format!(
            "changes its {name}, which the JVM fixes for a class that runs: a Java class gains or loses a nested class, or a record or sealed type changes"
        ));
    }
    Some("changes its modifiers or nested classes".to_owned())
}

/// The access flags of a member named on `owner`, looked for up its supertypes in the plugin.
fn resolve<'s>(
    owner: &str,
    member: &Member,
    class_of: &dyn Fn(&str) -> Option<&'s Class>,
) -> Option<u16> {
    let mut queue = vec![owner.to_owned()];
    let mut seen = BTreeSet::new();
    while let Some(name) = queue.pop() {
        let Some(class) = class_of(&name) else {
            continue;
        };
        if !seen.insert(name) {
            continue;
        }
        if let Some(access) = class.shape.members.get(member) {
            return Some(access & LINKAGE);
        }
        queue.extend(supertypes(class).cloned());
    }
    None
}

struct Plugin<'a> {
    running: BTreeMap<&'a str, Class>,
    built: BTreeMap<&'a str, Class>,
    held: BTreeMap<&'a str, String>,
}

impl Plugin<'_> {
    /// The class the JVM would have after the swap.
    fn effective(&self, name: &str) -> Option<&Class> {
        let is_running_one = self.held.contains_key(name) || !self.built.contains_key(name);
        if is_running_one {
            return self.running.get(name);
        }
        self.built.get(name)
    }

    fn is_missing_type(&self, name: &str) -> bool {
        self.built.contains_key(name) && self.effective(name).is_none()
    }

    /// An abstract method a running supertype still declares and the rebuilt class, written
    /// without it, does not implement.
    fn unimplemented_method(&self, class: &Class) -> Option<String> {
        let is_incomplete = class.shape.access & (ACC_ABSTRACT | ACC_INTERFACE) != 0;
        if is_incomplete {
            return None;
        }
        let mut queue: Vec<&String> = supertypes(class).collect();
        while let Some(name) = queue.pop() {
            let Some(supertype) = self.effective(name) else {
                continue;
            };
            let built = self.built.get(name.as_str());
            let missing = supertype.shape.members.iter().find(|(member, access)| {
                let is_kept = built.is_some_and(|found| found.shape.members.contains_key(member));
                let is_abstract = *access & ACC_ABSTRACT != 0;
                is_abstract && !is_kept && !class.shape.members.contains_key(member)
            });
            if let Some((member, _)) = missing {
                return Some(format!(
                    "does not implement {}.{}, which the running IDE still declares",
                    simple(name),
                    member.name
                ));
            }
            queue.extend(supertypes(supertype));
        }
        None
    }

    /// Why a class that keeps its shape cannot link in the running JVM.
    fn unlinkable(&self, name: &str) -> Option<String> {
        let class = self.built.get(name)?;
        if let Some(missing) = class.types.iter().find(|found| self.is_missing_type(found)) {
            let missing = simple(missing);
            return Some(format!("uses {missing}, which the running IDE lacks"));
        }
        let changed_lambda = class
            .lambdas
            .iter()
            .find(|made| self.held.contains_key(made.as_str()));
        if let Some(made) = changed_lambda {
            return Some(format!("makes a lambda of {}, which waits", simple(made)));
        }
        let missing = class.references.iter().find(|(owner, member)| {
            let built = resolve(owner, member, &|found| self.built.get(found));
            let effective = resolve(owner, member, &|found| self.effective(found));
            built.is_some() && built != effective
        });
        if let Some((owner, member)) = missing {
            let (owner, member) = (simple(owner), &member.name);
            return Some(format!(
                "calls {owner}.{member}, which the running IDE lacks"
            ));
        }
        self.unimplemented_method(class)
    }
}

/// The rebuilt jar with the held classes as they run.
fn merge(running: &Entries, built: &Entries, held: &BTreeMap<&str, String>) -> Entries {
    let mut merged = built.clone();
    for name in held.keys() {
        let entry = format!("{name}.class");
        match running.get(&entry) {
            Some(bytes) => merged.insert(entry, bytes.clone()),
            None => merged.remove(&entry),
        };
    }
    // A removed class stays: a held one may still name it
    for (entry, bytes) in running {
        let is_kept = class_name(entry).is_some() && !held.contains_key(entry.as_str());
        if is_kept {
            merged.entry(entry.clone()).or_insert_with(|| bytes.clone());
        }
    }
    merged
}

/// A rebuilt class whose code is the running one's but for the line numbers is the running class:
/// a comment above it moved them, and the JVM has nothing to take.
fn keep_running_where_only_lines_moved(running: &Entries, rewritten: &mut Entries) {
    for (entry, bytes) in rewritten.iter_mut() {
        let Some(before) = running.get(entry).filter(|before| *before != bytes) else {
            continue;
        };
        let is_same = behaviour(before).is_some_and(|digest| behaviour(bytes) == Some(digest));
        if is_same {
            bytes.clone_from(before);
        }
    }
}

/// A note for each class that comes under a new name: the static fields whose values start over,
/// and what its living objects hold, which only the objects made from now on lose.
fn restarted_notes<'a>(
    plugin: &'a Plugin<'_>,
    versions: &'a Renames,
    running: &'a Entries,
    renewable: &'a BTreeSet<String>,
) -> impl Iterator<Item = String> + 'a {
    let before = current_renames(running);
    let renamed: BTreeSet<String> = versions
        .changed_since(&before)
        .filter(|(_, to)| !plugin.held.contains_key(to.as_str()))
        .map(|(from, _)| from.to_owned())
        .collect();
    plugin
        .running
        .iter()
        .filter(move |(name, _)| renamed.contains(source_name(name)))
        .flat_map(move |(name, class)| {
            let shown = simple(source_name(name));
            let statics = restarted(name, class);
            let statics = (!statics.is_empty()).then(|| {
                format!(
                    "{shown} comes under a new name, so its static fields {} start over from their initializers",
                    statics.join(", ")
                )
            });
            let state = lost_state(class);
            let state = (!state.is_empty()).then(|| {
                let fate = if renewable.contains(source_name(name)) {
                    "its contribution registers again with new objects"
                } else {
                    "living objects keep the old class until they are replaced"
                };
                format!(
                    "{shown} comes under a new name, so {fate}, and the objects made from now on start {} over",
                    state.join(", ")
                )
            });
            statics.into_iter().chain(state)
        })
}

/// Why a class the JVM refused to define waits.
const REFUSED_REASON: &str =
    "its supertype is in a module the running IDE has not loaded for the plugin; the next start has it";

/// `running` is the jar the JVM's classes come from, and `built` the one just built.
pub(crate) fn split(running: &Entries, built: &Entries, is_hot_fields: bool) -> Split {
    split_refusing(running, built, is_hot_fields, &BTreeSet::new())
}

/// As `split`, with the classes (by internal name) the JVM already refused to define held too,
/// with the classes that need them.
pub(crate) fn split_refusing(
    running: &Entries,
    built: &Entries,
    is_hot_fields: bool,
    refused: &BTreeSet<String>,
) -> Split {
    let built = &align(running, built);
    let renewable = contributed(built);
    let (candidate, versions) = versioned(running, built, is_hot_fields);
    let (mut rewritten, blocked) = (candidate.entries, candidate.blocked);
    keep_running_where_only_lines_moved(running, &mut rewritten);
    let platform = candidate.platform;
    let wake = candidate.wake;
    let changed: Vec<&str> = rewritten
        .iter()
        .filter(|(entry, bytes)| running.get(*entry) != Some(*bytes))
        .filter_map(|(entry, _)| class_name(entry))
        .collect();
    let mut plugin = Plugin {
        running: classes_of(running),
        built: classes_of(&rewritten),
        held: BTreeMap::new(),
    };
    for &name in changed.iter().filter(|name| refused.contains(**name)) {
        plugin.held.insert(name, REFUSED_REASON.to_owned());
    }
    for &name in &changed {
        if plugin.held.contains_key(name) {
            continue;
        }
        // What cannot be read cannot be judged
        let is_unread = !plugin.built.contains_key(name)
            || (running.contains_key(&format!("{name}.class"))
                && !plugin.running.contains_key(name));
        if is_unread {
            plugin.held.insert(name, "cannot be read".to_owned());
            continue;
        }
        let pair = plugin.running.get(name).zip(plugin.built.get(name));
        let why = pair.and_then(|(old, new)| reshaped(old, new));
        if let Some(reason) = why.or_else(|| blocked.get(name).cloned()) {
            plugin.held.insert(name, reason);
        }
    }
    // What the rewrite wrote for a held class names members only its new version has
    for &name in &changed {
        let owner = name.split_once(GENERATED_MARK).map(|(owner, _)| owner);
        if let Some(owner) = owner.filter(|owner| plugin.held.contains_key(*owner)) {
            let reason = format!("belongs to {}, which waits", simple(owner));
            plugin.held.insert(name, reason);
        }
    }
    // Holding one class can leave another without what it needs, until nothing more is held
    loop {
        let found = changed
            .iter()
            .filter(|name| !plugin.held.contains_key(*name))
            .find_map(|&name| Some((name, plugin.unlinkable(name)?)));
        let Some((name, reason)) = found else {
            break;
        };
        plugin.held.insert(name, reason);
    }
    // A held version is not defined, so a contribution that named it could only fail to load it
    let renewed = versions
        .changed_since(&current_renames(running))
        .filter(|(_, to)| !plugin.held.contains_key(to.as_str()))
        .map(|(from, to)| (dotted(from), dotted(&to)))
        .collect();
    let mut notes = candidate.notes;
    notes.extend(restarted_notes(&plugin, &versions, running, &renewable));
    Split {
        merged: merge(running, &rewritten, &plugin.held),
        swapped: changed.len() - plugin.held.len(),
        renewed,
        notes,
        platform: platform
            .into_iter()
            .filter(|found| !plugin.held.contains_key(found.root.as_str()))
            .collect(),
        wake: wake
            .into_iter()
            .filter(|name| !plugin.held.contains_key(name.as_str()))
            .map(|name| dotted(&name))
            .collect(),
        held: plugin
            .held
            .into_iter()
            .filter(|(name, _)| !name.contains(GENERATED_MARK))
            .map(|(name, reason)| (dotted(name), reason))
            .collect(),
    }
}

pub(in crate::jvm::classes) mod rename;
#[cfg(test)]
mod tests;
