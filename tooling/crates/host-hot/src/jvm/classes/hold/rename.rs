//! What takes a new name: a reshaped class whose objects can be made again, or that holds nothing.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::{
    self, is_derived, Families, Rewritten, GENERATED_MARK, STATE_FIELD,
};
use crate::jvm::classes::hold::classes_of;
use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::{Class, Member, ACC_ENUM, ACC_FINAL, ACC_STATIC};
use crate::jvm::classes::version::{current_renames, rename_all, source_name, Renames};

const CONTRIBUTIONS_FILE: &str = "intellij-svelte-dev.json";

/// Why `class` holds something a class of another name would not: what its objects hold. What
/// the class itself holds is never a reason: the new class runs its static initializer, so each of
/// its static fields starts over, and [`restarted`] names them for the console. `is_static_only`
/// asks for what the class itself holds, and not its instances.
fn state(class: &Class, is_static_only: bool) -> Option<&str> {
    // Living objects hold an enum's constants, which a new class would make again as others
    let is_enum = class.shape.access & ACC_ENUM != 0;
    if is_enum {
        return class
            .shape
            .members
            .iter()
            .find(|(member, access)| *access & ACC_ENUM != 0 && !member.descriptor.starts_with('('))
            .map(|(member, _)| member.name.as_str());
    }
    if is_static_only {
        return None;
    }
    let moved = class
        .declared
        .iter()
        .flatten()
        .map(|(member, _)| member.name.as_str())
        .next();
    let kept = class.shape.members.iter().find_map(|(member, access)| {
        // The one field the rewrite adds holds only what `declared` lists
        let is_skipped = member.name == STATE_FIELD
            || member.descriptor.starts_with('(')
            || access & ACC_STATIC != 0
            || is_derived(&member.name, &member.descriptor);
        (!is_skipped).then_some(member.name.as_str())
    });
    kept.or(moved)
}

/// The static fields of `class` whose values start over when it comes under a new name: all but
/// constants, what is derived again, and the one instance of a Kotlin object or companion, which
/// the new class makes anew.
pub(super) fn restarted<'a>(name: &str, class: &'a Class) -> Vec<&'a str> {
    let own = format!("L{name};");
    class
        .shape
        .members
        .iter()
        .filter(|(member, access)| {
            let is_static_field = **access & ACC_STATIC != 0 && !member.descriptor.starts_with('(');
            let is_constant_type = !member.descriptor.starts_with(['L', '['])
                || member.descriptor == "Ljava/lang/String;";
            let is_same_in_both = **access & ACC_FINAL != 0
                && (is_constant_type
                    || member.descriptor == own
                    || is_nested_singleton(name, member));
            is_static_field && !is_same_in_both && !is_derived(&member.name, &member.descriptor)
        })
        .map(|(member, _)| member.name.as_str())
        .collect()
}

/// Whether a field holds the one instance of a class nested with its own, as a Kotlin companion
/// does: only the class reaches it, so a new class makes it again and what it holds starts over,
/// as it does when a contribution registers again.
fn is_nested_singleton(name: &str, member: &Member) -> bool {
    let held = member
        .descriptor
        .strip_prefix('L')
        .and_then(|rest| rest.strip_suffix(';'));
    held.is_some_and(|held| held != name && outermost(held) == outermost(name))
}

fn outermost(name: &str) -> &str {
    let source = source_name(name);
    source.split_once('$').map_or(source, |(outer, _)| outer)
}

/// The field that keeps `name` from coming under a new name: one it holds, or a static one of a
/// class nested with it, which moves with it.
pub(super) fn kept_by<'a>(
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
        // What the rewrite wrote holds nothing of the plugin's
        .filter(|(found, _)| outermost(found) == moved && !found.contains(GENERATED_MARK))
        .find_map(|(found, class)| state(class, *found != name))
}

/// The rebuilt jar as it would be handed over: renamed, and for a development run that holds
/// state in one field, rewritten against what runs.
fn candidate(
    running: &Entries,
    built: &Entries,
    renames: &Renames,
    is_hot_fields: bool,
) -> Rewritten {
    let families = Families::read(running, built, renames);
    let mut moved_on = rename_all(built, renames, &families.sources());
    families.apply(&mut moved_on, running);
    if is_hot_fields {
        return fields::rewrite(&moved_on, running);
    }
    fields::keep_constants(&mut moved_on, running);
    Rewritten {
        entries: moved_on,
        ..Rewritten::default()
    }
}

/// Gives a new name to every reshaped class that holds no state, and to every class that must
/// follow it, since the JVM redefines method bodies only.
pub(super) fn versioned(
    running: &Entries,
    built: &Entries,
    renewable: &BTreeSet<String>,
    is_hot_fields: bool,
) -> (Rewritten, Renames) {
    let old = classes_of(running);
    let mut renames = current_renames(running);
    loop {
        let candidate = candidate(running, built, &renames, is_hot_fields);
        let found: BTreeSet<String> = classes_of(&candidate.entries)
            .iter()
            .filter(|(name, class)| {
                let is_blocked = candidate.blocked.contains_key(**name);
                let is_reshaped = old
                    .get(*name)
                    .is_some_and(|before| before.shape != class.shape || is_blocked);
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
pub(in crate::jvm::classes) fn contributed(built: &Entries) -> BTreeSet<String> {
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

pub(super) fn dotted(name: &str) -> String {
    name.replace('/', ".")
}
