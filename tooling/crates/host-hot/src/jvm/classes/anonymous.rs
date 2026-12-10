//! Gives the anonymous classes of a rebuilt jar the names their running counterparts have. The
//! compiler numbers them in source order (`C$1`, `C$show$2`), so adding or removing one hands its
//! number to a different class, which no redefinition could take.

use std::cmp::Reverse;
use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::{GENERATED_MARK, STATE_FIELD};
use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::{parse, rewrite_texts, Class};

const VERSION_MARK: &str = "$$v";

/// An anonymous class of a build: its name, its number and what it is.
type Anonymous<'a> = (&'a str, u32, &'a Class);

/// New class names by the ones the build wrote, as `p/C$1`.
type Names = BTreeMap<String, String>;

/// `p/C` and 2 of `p/C$2`.
fn numbered(name: &str) -> Option<(&str, u32)> {
    let (prefix, number) = name.rsplit_once('$')?;
    let is_number = number.bytes().all(|byte| byte.is_ascii_digit());
    is_number.then(|| Some((prefix, number.parse().ok()?)))?
}

/// The name the sources give a class, and its version: `p/C$1` and 2 of `p/C$$v2$1`.
fn unversioned(name: &str) -> (String, u32) {
    let Some((outer, rest)) = name.split_once(VERSION_MARK) else {
        return (name.to_owned(), 0);
    };
    let digits = rest.len()
        - rest
            .trim_start_matches(|next: char| next.is_ascii_digit())
            .len();
    let (version, nested) = rest.split_at_checked(digits).unwrap_or((rest, ""));
    (format!("{outer}{nested}"), version.parse().unwrap_or(0))
}

/// A type or descriptor without the numbers of anonymous classes, which say nothing of the class.
fn without_numbers(text: &str) -> String {
    let (source, _) = unversioned(text);
    let mut pieces = source.split('$');
    let mut plain = pieces.next().unwrap_or_default().to_owned();
    for piece in pieces {
        plain.push('$');
        plain.push_str(piece.trim_start_matches(|next: char| next.is_ascii_digit()));
    }
    plain
}

fn supertypes(class: &Class) -> (Option<String>, Vec<String>) {
    let shape = &class.shape;
    (
        shape.parent.as_deref().map(without_numbers),
        shape
            .interfaces
            .iter()
            .map(|found| without_numbers(found))
            .collect(),
    )
}

/// The members the sources gave a class, whether or not a development rewrite moved them.
fn members(class: &Class) -> BTreeSet<(String, String)> {
    let moved = class.declared.iter().flatten().map(|(member, _)| member);
    class
        .shape
        .members
        .keys()
        .chain(moved)
        .filter(|member| member.name != STATE_FIELD && !member.name.contains(GENERATED_MARK))
        .map(|member| (member.name.clone(), without_numbers(&member.descriptor)))
        .collect()
}

/// How alike two classes with the same supertypes are: fewer members that differ, then more that
/// are shared, then the same number. Greater is closer. Nothing for a class that cannot take the
/// other's place.
type Likeness = (Reverse<usize>, usize, bool);

fn likeness(running: &Class, built: &Class, is_same_number: bool) -> Option<Likeness> {
    let is_other_shape = supertypes(running) != supertypes(built);
    if is_other_shape {
        return None;
    }
    let (old, new) = (members(running), members(built));
    if captures::is_recaptured(built, &old, &new) {
        return None;
    }
    let differing = old.symmetric_difference(&new).count();
    Some((
        Reverse(differing),
        old.intersection(&new).count(),
        is_same_number,
    ))
}

/// `name` with the longest renamed class it is, or is nested in, replaced.
fn moved(name: &str, names: &Names) -> String {
    if let Some(found) = names.get(name) {
        return found.clone();
    }
    name.rsplit_once('$').map_or_else(
        || name.to_owned(),
        |(outer, nested)| format!("{}${nested}", moved(outer, names)),
    )
}

/// Names the built classes numbered under one prefix after the running ones under `target`.
fn name_group(
    target: &str,
    built: &[Anonymous<'_>],
    running: &BTreeMap<u32, &Class>,
    names: &mut Names,
) {
    let mut pairs: Vec<(Likeness, usize, u32)> = built
        .iter()
        .enumerate()
        .flat_map(|(i_built, (_, number, class))| {
            running.iter().filter_map(move |(&old, found)| {
                let is_same_number = old == *number;
                Some((likeness(found, class, is_same_number)?, i_built, old))
            })
        })
        .collect();
    pairs.sort_by_key(|pair| Reverse(pair.0));
    let mut found: BTreeMap<usize, u32> = BTreeMap::new();
    let mut taken: BTreeSet<u32> = BTreeSet::new();
    for (_, i_built, old) in pairs {
        let is_unnamed = !found.contains_key(&i_built);
        let is_matched = is_unnamed && taken.insert(old);
        if is_matched {
            found.insert(i_built, old);
        }
    }
    // A class with no counterpart must not take the number of a running one
    taken.extend(running.keys());
    for (i_built, (name, number, _)) in built.iter().enumerate() {
        let number = found.get(&i_built).copied().unwrap_or_else(|| {
            let free = if taken.contains(number) {
                taken.last().map_or(*number, |last| last.saturating_add(1))
            } else {
                *number
            };
            taken.insert(free);
            free
        });
        names.insert((*name).to_owned(), format!("{target}${number}"));
    }
}

/// The new name of every built class whose name changes.
fn renamed(running: &Entries, built: &Entries) -> Names {
    let mut latest: BTreeMap<String, (u32, Class)> = BTreeMap::new();
    for (entry, bytes) in running {
        let Some((name, class)) = class_name(entry).zip(parse(bytes)) else {
            continue;
        };
        let (source, version) = unversioned(name);
        let is_older = latest
            .get(&source)
            .is_some_and(|(found, _)| *found > version);
        if !is_older {
            latest.insert(source, (version, class));
        }
    }
    let classes: BTreeMap<&str, Class> = built
        .iter()
        .filter_map(|(entry, bytes)| Some((class_name(entry)?, parse(bytes)?)))
        .collect();
    // Outer classes first: a nested one is looked for under its outer class's new name
    let mut groups: BTreeMap<(usize, &str), Vec<Anonymous<'_>>> = BTreeMap::new();
    for (name, class) in &classes {
        let anonymous = numbered(name).filter(|_| !name.contains(GENERATED_MARK));
        if let Some((prefix, number)) = anonymous {
            let depth = prefix.matches('$').count();
            groups
                .entry((depth, prefix))
                .or_default()
                .push((name, number, class));
        }
    }
    let mut names = Names::new();
    for ((_, prefix), group) in &groups {
        let target = moved(prefix, &names);
        let before: BTreeMap<u32, &Class> = latest
            .iter()
            .filter_map(|(name, (_, class))| {
                let (found, number) = numbered(name)?;
                (found == target).then_some((number, class))
            })
            .collect();
        name_group(&target, group, &before, &mut names);
    }
    classes
        .keys()
        .map(|name| ((*name).to_owned(), moved(name, &names)))
        .filter(|(from, to)| from != to)
        .collect()
}

/// A constant with each renamed class it names, alone or in a descriptor, replaced; nothing when
/// it names none.
fn replaced(text: &str, names: &Names) -> Option<String> {
    if let Some(found) = names.get(text) {
        return Some(found.clone());
    }
    let mut written = String::with_capacity(text.len());
    let mut rest = text;
    let mut is_changed = false;
    while let Some((before, after)) = rest.split_once('L') {
        written.push_str(before);
        written.push('L');
        rest = after;
        let found = after
            .find([';', '<'])
            .and_then(|end| after.split_at_checked(end))
            .and_then(|(class, tail)| Some((names.get(class)?, tail)));
        if let Some((target, tail)) = found {
            written.push_str(target);
            rest = tail;
            is_changed = true;
        }
    }
    written.push_str(rest);
    is_changed.then_some(written)
}

/// `built`, with its anonymous classes named as `running` has them.
pub(super) fn align(running: &Entries, built: &Entries) -> Entries {
    let names = renamed(running, built);
    if names.is_empty() {
        return built.clone();
    }
    built
        .iter()
        .map(|(entry, bytes)| {
            let Some(name) = class_name(entry) else {
                return (entry.clone(), bytes.clone());
            };
            let entry = names
                .get(name)
                .map_or_else(|| entry.clone(), |found| format!("{found}.class"));
            let rewritten = rewrite_texts(bytes, &|text| replaced(text, &names));
            (entry, rewritten.unwrap_or_else(|| bytes.clone()))
        })
        .collect()
}

mod captures;
#[cfg(test)]
mod tests;
