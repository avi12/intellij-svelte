//! Splits a rebuilt jar into what the running JVM takes, what it takes under a new name and what
//! waits for its restart. The JVM is never asked to reshape a class: enhanced redefinition has
//! crashed the IDE.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::{
    parse, Class, Member, ACC_ABSTRACT, ACC_FINAL, ACC_INTERFACE, ACC_PRIVATE, ACC_PROTECTED,
    ACC_PUBLIC, ACC_STATIC,
};
use crate::jvm::classes::version::{current_renames, rename_all, source_name, Renames};

const CONTRIBUTIONS_FILE: &str = "intellij-svelte-dev.json";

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

/// Why `class` holds something a class of another name would not: only a constant, and a Kotlin
/// object's own instance, are the same in both. `is_static_only` asks for what the class itself
/// holds, and not its instances.
fn state<'a>(name: &str, class: &'a Class, is_static_only: bool) -> Option<&'a str> {
    let own = format!("L{name};");
    class.shape.members.iter().find_map(|(member, access)| {
        let is_method = member.descriptor.starts_with('(');
        let is_static = access & ACC_STATIC != 0;
        let is_skipped = is_method || (is_static_only && !is_static);
        let is_constant_type =
            !member.descriptor.starts_with(['L', '[']) || member.descriptor == "Ljava/lang/String;";
        let is_same_in_both =
            is_static && access & ACC_FINAL != 0 && (is_constant_type || member.descriptor == own);
        (!is_skipped && !is_same_in_both).then_some(member.name.as_str())
    })
}

fn outermost(name: &str) -> &str {
    let source = source_name(name);
    source.split_once('$').map_or(source, |(outer, _)| outer)
}

/// The field that keeps `name` from coming under a new name: one it holds, or a static one of a
/// class nested with it, which moves with it.
fn kept_by<'a>(
    name: &str,
    running: &'a BTreeMap<&str, Class>,
    renewable: &BTreeSet<String>,
) -> Option<&'a str> {
    let moved = outermost(name);
    // A class a contribution names is made again with the new name, so what its objects hold
    // starts over, as it does when the contribution registers again
    if renewable.contains(moved) {
        return None;
    }
    running
        .iter()
        .filter(|(found, _)| outermost(found) == moved)
        .find_map(|(found, class)| state(found, class, *found != name))
}

/// Gives a new name to every reshaped class that holds no state, and to every class that must
/// follow it, since the JVM redefines method bodies only.
fn versioned(
    running: &Entries,
    built: &Entries,
    renewable: &BTreeSet<String>,
) -> (Entries, Renames) {
    let old = classes_of(running);
    let mut renames = current_renames(running);
    loop {
        let candidate = rename_all(built, &renames);
        let found: BTreeSet<String> = classes_of(&candidate)
            .iter()
            .filter(|(name, class)| {
                let is_reshaped = old
                    .get(*name)
                    .is_some_and(|before| before.shape != class.shape);
                is_reshaped && kept_by(name, &old, renewable).is_none()
            })
            .map(|(name, _)| (*name).to_owned())
            .collect();
        if found.is_empty() {
            return (candidate, renames);
        }
        renames.advance(&found);
    }
}

/// The outermost classes, as `p/C`, that a contribution of the built jar names: the host
/// registers each again from the class it now has, which makes its objects anew.
fn contributed(built: &Entries) -> BTreeSet<String> {
    let mut texts = Vec::new();
    for (entry, bytes) in built {
        if entry.ends_with(CONTRIBUTIONS_FILE) {
            let value = serde_json::from_slice(bytes).unwrap_or(serde_json::Value::Null);
            strings(&value, &mut texts);
        }
    }
    built
        .keys()
        .filter_map(|entry| class_name(entry))
        .filter(|name| {
            let wanted = dotted(source_name(name));
            texts.iter().any(|text| names(text, &wanted))
        })
        .map(|name| outermost(name).to_owned())
        .collect()
}

fn strings(value: &serde_json::Value, found: &mut Vec<String>) {
    match value {
        serde_json::Value::String(text) => found.push(text.clone()),
        serde_json::Value::Array(items) => items.iter().for_each(|item| strings(item, found)),
        serde_json::Value::Object(members) => {
            members.values().for_each(|item| strings(item, found));
        }
        _ => {}
    }
}

/// Whether `text` holds `class` as an attribute value or element text.
fn names(text: &str, class: &str) -> bool {
    text.match_indices(class).any(|(start, _)| {
        let before = text.get(..start).and_then(|head| head.chars().next_back());
        let after = text
            .get(start + class.len()..)
            .and_then(|tail| tail.chars().next());
        let is_open = matches!(before, Some('"' | '\'' | '>'));
        is_open && matches!(after, Some('"' | '\'' | '<' | '$'))
    })
}

fn dotted(name: &str) -> String {
    name.replace('/', ".")
}

/// `running` is the jar the JVM's classes come from, and `built` the one just built.
pub(crate) fn split(running: &Entries, built: &Entries) -> Split {
    let renewable = contributed(built);
    let (rewritten, versions) = versioned(running, built, &renewable);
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
            let kept = kept_by(name, &plugin.running, &renewable)
                .map_or_else(String::new, |field| {
                    format!(", and a new class would lose what its field {field} holds")
                });
            plugin.held.insert(name, format!("{reason}{kept}"));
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
    let renewed = versions
        .changed_since(&current_renames(running))
        .map(|(from, to)| (dotted(from), dotted(&to)))
        .collect();
    Split {
        merged: merge(running, &rewritten, &plugin.held),
        swapped: changed.len() - plugin.held.len(),
        renewed,
        held: plugin
            .held
            .into_iter()
            .map(|(name, reason)| (dotted(name), reason))
            .collect(),
    }
}

#[cfg(test)]
mod tests;
