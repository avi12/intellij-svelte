//! Splits a rebuilt jar into what the running JVM takes, what it takes under a new name and what
//! waits for its restart.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::{
    parse, Class, Member, ACC_ABSTRACT, ACC_ENUM, ACC_INTERFACE, ACC_PRIVATE, ACC_PROTECTED,
    ACC_PUBLIC, ACC_STATIC,
};
use crate::jvm::classes::version::{current_renames, rename_all, source_name, Renames};

/// The flags a caller's instruction depends on.
const LINKAGE: u16 = ACC_PUBLIC | ACC_PRIVATE | ACC_PROTECTED | ACC_STATIC | ACC_ABSTRACT;

const OBJECT: &str = "java/lang/Object";

/// What the running JVM's redefinition takes of a loaded class.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Redefinition {
    /// Method bodies only.
    Standard,
    /// The `JetBrains` Runtime's enhanced redefinition: members and interfaces come and go, and a
    /// superclass can be put in between, but never taken away.
    Enhanced,
}

#[derive(Debug)]
pub(crate) struct Split {
    /// The rebuilt jar with each held class as the JVM runs it now.
    pub(crate) merged: Entries,
    /// The classes that wait for a restart, by dotted name, with why.
    pub(crate) held: BTreeMap<String, String>,
    /// How many new or changed classes the merged jar brings.
    pub(crate) swapped: usize,
    /// The classes whose shape changed, by dotted name, each with the name it now has: what holds
    /// an instance of one is made again.
    pub(crate) renewed: BTreeMap<String, String>,
    /// The instance fields a swap adds to a class the JVM runs, as `p.C.field`: no constructor
    /// runs again, so objects made before keep them null or zero.
    pub(crate) unset: Vec<String>,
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

/// Whether `old`'s superclass is still above `new` in the rebuilt jar.
fn keeps_superclass(old: &Class, new: &Class, built: &BTreeMap<&str, Class>) -> bool {
    let Some(wanted) = old.shape.parent.as_deref() else {
        return true;
    };
    let is_root = wanted == OBJECT;
    if is_root {
        return true;
    }
    let mut next = new.shape.parent.as_deref();
    let mut seen = BTreeSet::new();
    while let Some(name) = next {
        let is_found = name == wanted;
        if is_found {
            return true;
        }
        if !seen.insert(name) {
            break;
        }
        next = built
            .get(name)
            .and_then(|class| class.shape.parent.as_deref());
    }
    false
}

/// The names of an enum's constants.
fn constants(class: &Class) -> BTreeSet<&str> {
    class
        .shape
        .members
        .iter()
        .filter(|(_, access)| *access & ACC_ENUM != 0)
        .map(|(member, _)| member.name.as_str())
        .collect()
}

/// The classes even enhanced redefinition cannot change, so they come under a new name.
fn refused(running: &Entries, built: &Entries) -> BTreeSet<String> {
    let old = classes_of(running);
    let new = classes_of(built);
    new.iter()
        .filter_map(|(name, class)| {
            let before = old.get(name)?;
            let is_enum = class.shape.access & ACC_ENUM != 0;
            let has_other_constants = is_enum && constants(before) != constants(class);
            let is_refused = has_other_constants || !keeps_superclass(before, class, &new);
            is_refused.then(|| (*name).to_owned())
        })
        .collect()
}

/// Gives every class that cannot be redefined, and every class that must follow it, a new name.
fn versioned(running: &Entries, built: &Entries) -> (Entries, Renames) {
    let mut renames = current_renames(running);
    loop {
        let candidate = rename_all(built, &renames);
        let found = refused(running, &candidate);
        if found.is_empty() {
            return (candidate, renames);
        }
        renames.advance(&found);
    }
}

fn dotted(name: &str) -> String {
    name.replace('/', ".")
}

/// Whether `name`, or a class above it in the jar, is a renewed one.
fn inherits(
    name: &str,
    classes: &BTreeMap<&str, Class>,
    renewed: &BTreeMap<String, String>,
) -> bool {
    renewed.contains_key(&dotted(source_name(name)))
        || classes
            .get(name)
            .is_some_and(|class| supertypes(class).any(|found| inherits(found, classes, renewed)))
}

/// The instance fields `new` has and `old` lacks.
fn added_fields(name: &str, old: &Class, new: &Class) -> Vec<String> {
    new.shape
        .members
        .iter()
        .filter(|(member, access)| {
            let is_field = !member.descriptor.starts_with('(');
            let is_instance = *access & ACC_STATIC == 0;
            is_field && is_instance && !old.shape.members.contains_key(member)
        })
        .map(|(member, _)| format!("{}.{}", dotted(name), member.name))
        .collect()
}

fn split_enhanced(running: &Entries, built: &Entries) -> Split {
    let (rewritten, versions) = versioned(running, built);
    let before = classes_of(running);
    let after = classes_of(&rewritten);
    let mut held = BTreeMap::new();
    let mut renewed = BTreeMap::new();
    let mut swapped = 0;
    let mut unset = Vec::new();
    for (entry, bytes) in &rewritten {
        let Some(name) = class_name(entry) else {
            continue;
        };
        let is_unchanged = running.get(entry) == Some(bytes);
        if is_unchanged {
            continue;
        }
        let is_unread = !after.contains_key(name)
            || (running.contains_key(entry) && !before.contains_key(name));
        if is_unread {
            held.insert(name, "cannot be read".to_owned());
            continue;
        }
        swapped += 1;
        if let Some((old, new)) = before.get(name).zip(after.get(name)) {
            unset.extend(added_fields(name, old, new));
        }
        let is_reshaped = before
            .get(name)
            .zip(after.get(name))
            .is_some_and(|(old, new)| old.shape != new.shape);
        if is_reshaped {
            renewed.insert(dotted(source_name(name)), dotted(name));
        }
    }
    // What extends a reshaped class is as new as it is: a descriptor names the subclass
    for (name, class) in &after {
        let is_below = supertypes(class).any(|found| inherits(found, &after, &renewed));
        if is_below {
            renewed
                .entry(dotted(source_name(name)))
                .or_insert_with(|| dotted(name));
        }
    }
    for (from, to) in versions.changed_since(&current_renames(running)) {
        renewed.insert(dotted(from), dotted(&to));
    }
    let merged = merge(running, &rewritten, &held);
    Split {
        merged,
        swapped,
        renewed,
        unset,
        held: held
            .into_iter()
            .map(|(name, reason)| (dotted(name), reason))
            .collect(),
    }
}

/// `running` is the jar the JVM's classes come from, and `built` the one just built.
pub(crate) fn split(running: &Entries, built: &Entries, redefinition: Redefinition) -> Split {
    match redefinition {
        Redefinition::Standard => split_standard(running, built),
        Redefinition::Enhanced => split_enhanced(running, built),
    }
}

fn split_standard(running: &Entries, built: &Entries) -> Split {
    let changed: Vec<&str> = built
        .iter()
        .filter(|(entry, bytes)| running.get(*entry) != Some(*bytes))
        .filter_map(|(entry, _)| class_name(entry))
        .collect();
    let mut plugin = Plugin {
        running: classes_of(running),
        built: classes_of(built),
        held: BTreeMap::new(),
    };
    for &name in &changed {
        // What cannot be read cannot be judged
        let is_unread = !plugin.built.contains_key(name)
            || (running.contains_key(&format!("{name}.class"))
                && !plugin.running.contains_key(name));
        if is_unread {
            plugin.held.insert(name, "cannot be read".to_owned());
            continue;
        }
        let pair = plugin.running.get(name).zip(plugin.built.get(name));
        if let Some(reason) = pair.and_then(|(old, new)| reshaped(old, new)) {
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
    Split {
        merged: merge(running, built, &plugin.held),
        swapped: changed.len() - plugin.held.len(),
        renewed: BTreeMap::new(),
        unset: Vec::new(),
        held: plugin
            .held
            .into_iter()
            .map(|(name, reason)| (dotted(name), reason))
            .collect(),
    }
}

#[cfg(test)]
mod tests;
