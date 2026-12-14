//! Brings the classes of a rebuilt jar into the running plugin: defines the new ones into the
//! plugin's own loader and redefines the loaded ones that changed. Only method bodies change in a
//! loaded class: a reshaped one arrives under a new name (`jvm/classes/hold.rs`). Pure: the JVM is
//! a [`Target`], which the tests replace.

use std::collections::{BTreeMap, HashMap};
use std::fmt;
use std::path::{Path, PathBuf};

use crate::classes::{Built, Running};
use crate::references;

/// Why nothing, or not everything, was swapped: the reasons `dev` reads (`host/failure.rs`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Reason {
    RedefinitionUnsupported,
    PluginNotLoaded,
    RedefinitionFailed,
}

impl Reason {
    const fn code(self) -> &'static str {
        match self {
            Self::RedefinitionUnsupported => "redefinitionUnsupported",
            Self::PluginNotLoaded => "pluginNotLoaded",
            Self::RedefinitionFailed => "redefinitionFailed",
        }
    }
}

/// A swap that failed: a reason `dev` knows, then what was seen.
#[derive(Debug, PartialEq, Eq)]
pub(crate) struct Failure {
    reason: Reason,
    detail: String,
}

impl Failure {
    pub(crate) fn new(reason: Reason, detail: impl Into<String>) -> Self {
        Self {
            reason,
            detail: detail.into(),
        }
    }

    /// A failure of the JVM itself, which `dev` reads as a failed redefinition.
    pub(crate) fn of_jvm(detail: impl Into<String>) -> Self {
        Self::new(Reason::RedefinitionFailed, detail)
    }
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "{} {}", self.reason.code(), self.detail)
    }
}

/// What defining a class into the plugin's loader came to.
pub(crate) enum Defined<C> {
    Added,
    /// A class it needs is not defined yet: tried again in the next pass.
    MissingClass(String),
    /// The loader read it meanwhile, while a subclass was defined: it is redefined instead.
    Loaded(C),
}

/// Loaded classes by name.
pub(crate) type Loaded<C> = HashMap<String, Vec<C>>;

/// The running JVM, as a swap sees it.
pub(crate) trait Target {
    /// A loaded class.
    type Class;
    /// The JVM's version when it cannot redefine classes at all.
    fn redefinition_unsupported(&self) -> Option<String>;
    /// The loaded classes of the newest copy of the plugin among the built ones, by name; `None`
    /// when no class of the plugin is loaded. A reload can leave the previous loader behind.
    fn own_classes(&mut self, built: &Built) -> Result<Option<Loaded<Self::Class>>, Failure>;
    fn is_modifiable(&mut self, class: &Self::Class) -> bool;
    /// Whether the plugin's loader finds the class in the jar it opened.
    fn is_in_jar(&mut self, name: &str) -> bool;
    /// Puts the listed libraries the loader lacks on its class path, answering how many.
    fn add_libraries(&mut self, listed: &[PathBuf]) -> Result<usize, Failure>;
    fn define(&mut self, name: &str, bytes: &[u8]) -> Result<Defined<Self::Class>, Failure>;
    /// Redefines all at once.
    fn redefine(&mut self, changed: &[(&Self::Class, &[u8])]) -> Result<(), Failure>;
}

/// Whether a class no object has loaded yet is defined now. One the plugin's jar lacks (a class
/// the rewrite made, such as a moved method's) is defined even when an earlier build had it: that
/// build may not have swapped, and nothing else would ever define it.
pub(crate) const fn is_pending(is_unchanged: bool, is_in_jar: bool) -> bool {
    !is_unchanged || !is_in_jar
}

/// The classes the JVM runs once a build was tried. A build that did not swap is not what runs:
/// the next one is compared with the classes that do, so a class this one left out (a supertype
/// unchanged since the last build that did swap) is defined then. A class a swap held still runs
/// as it did, so the next build tries it again.
pub(crate) fn running_after(running: Running, built: &Built, swapped: Option<&Held>) -> Running {
    let Some(held) = swapped else {
        return running;
    };
    let mut after = built.digests();
    for name in held.keys() {
        match running.get(name) {
            Some(digest) => after.insert(name.clone(), *digest),
            None => after.remove(name),
        };
    }
    after
}

/// The jars a loader lacks, by file name, of those listed.
pub(crate) fn missing_libraries<'a>(listed: &'a [PathBuf], held: &[String]) -> Vec<&'a Path> {
    listed
        .iter()
        .filter(|file| {
            let name = file.file_name().map(|name| name.to_string_lossy());
            !name.is_some_and(|name| held.iter().any(|found| *found == name))
        })
        .map(PathBuf::as_path)
        .collect()
}

/// The number the IDE gives each plugin class loader in its text, which grows with every load;
/// zero for any other loader.
pub(crate) fn instance_of(loader: &str) -> u64 {
    const MARK: &str = "instanceId=";
    let Some((_, after)) = loader.split_once(MARK) else {
        return 0;
    };
    let end = after
        .find(|found: char| !found.is_ascii_digit())
        .unwrap_or(after.len());
    after
        .get(..end)
        .and_then(|digits| digits.parse().ok())
        .unwrap_or(0)
}

/// The classes a swap left as they run, each with why, by internal name.
pub(crate) type Held = BTreeMap<String, String>;

/// What a swap did: its counts, and the classes it held, which the next build tries again.
#[derive(Debug, PartialEq, Eq)]
pub(crate) struct Swapped {
    pub(crate) said: String,
    pub(crate) held: Held,
}

/// Defines into the plugin's loader the classes it has not loaded that are new or changed (the jar
/// the IDE opened still holds the old bytes a later load would read), then redefines the changed
/// loaded ones at once. A class whose new supertype is defined later is tried again in the next
/// pass; one the loader read meanwhile is redefined. A class the JVM refuses is held with the
/// reason, as is every class that uses it, and everything else swaps.
pub(crate) fn swap<T: Target>(
    target: &mut T,
    running: &Running,
    built: &Built,
) -> Result<Swapped, Failure> {
    if let Some(version) = target.redefinition_unsupported() {
        return Err(Failure::new(Reason::RedefinitionUnsupported, version));
    }
    let Some(mut loaded) = target.own_classes(built)? else {
        return Err(Failure::new(
            Reason::PluginNotLoaded,
            "no class of the plugin is loaded",
        ));
    };
    let mut pending: Vec<&str> = Vec::new();
    for (name, class) in &built.classes {
        if loaded.contains_key(name) {
            continue;
        }
        let is_unchanged = running.get(name) == Some(&class.digest);
        if is_pending(is_unchanged, target.is_in_jar(name)) {
            pending.push(name);
        }
    }
    pending.sort_unstable();
    let mut held = Held::new();
    // Everything that can be asked is asked before the first class is defined
    loaded.retain(|name, classes| {
        let is_modifiable = classes.iter().all(|class| target.is_modifiable(class));
        if !is_modifiable {
            held.insert(name.clone(), "the JVM cannot modify it".to_owned());
        }
        is_modifiable
    });
    // A new class may extend one of a library the plugin did not have
    let libraries = target.add_libraries(&built.libraries)?;
    let added = define_pending(target, built, pending, &mut loaded, &mut held);
    let mut changed: BTreeMap<&str, (&Vec<T::Class>, &[u8])> = BTreeMap::new();
    for (name, classes) in &loaded {
        let Some(after) = built.classes.get(name) else {
            continue;
        };
        // A class unknown before but loaded came from a jar the IDE reloaded since: it is brought up to date too
        let is_changed = running.get(name) != Some(&after.digest);
        if is_changed {
            changed.insert(name, (classes, after.bytes.as_slice()));
        }
    }
    hold_users(
        built,
        changed.keys().copied().chain(added.iter().copied()),
        &mut held,
    );
    changed.retain(|name, _| !held.contains_key(*name));
    let redefined = redefine(target, &changed, &mut held);
    let added = added
        .iter()
        .filter(|name| !held.contains_key(**name))
        .count();
    let mut said = vec![format!("redefined={redefined} added={added}")];
    let has_libraries = libraries != 0;
    if has_libraries {
        said.push(format!("libraries={libraries}"));
    }
    if !held.is_empty() {
        said.push(format!("held={}", held.len()));
    }
    let said = said.join(" ");
    Ok(Swapped { said, held })
}

/// Redefines the changed classes at once; when the JVM refuses them, each alone, so one it refuses
/// holds only itself. Answers how many classes were redefined.
fn redefine<T: Target>(
    target: &mut T,
    changed: &BTreeMap<&str, (&Vec<T::Class>, &[u8])>,
    held: &mut Held,
) -> usize {
    let all = definitions(changed.values());
    let is_done = all.is_empty() || target.redefine(&all).is_ok();
    if is_done {
        return changed.len();
    }
    let mut redefined = 0;
    for (name, definition) in changed {
        match target.redefine(&definitions(std::iter::once(definition))) {
            Ok(()) => redefined += 1,
            Err(failure) => {
                held.insert(
                    (*name).to_owned(),
                    format!("the JVM refused it: {}", failure.detail),
                );
            }
        }
    }
    redefined
}

/// One definition per loaded copy of each class.
fn definitions<'a, C: 'a>(
    classes: impl Iterator<Item = &'a (&'a Vec<C>, &'a [u8])>,
) -> Vec<(&'a C, &'a [u8])> {
    classes
        .flat_map(|(copies, bytes)| copies.iter().map(move |class| (class, *bytes)))
        .collect()
}

/// Holds every one of `candidates` that names a held class, and what names those, until no more
/// is held: its new code would reach a class that is not there, or not as it was built.
fn hold_users<'a>(built: &Built, candidates: impl Iterator<Item = &'a str>, held: &mut Held) {
    let mut open: Vec<&str> = candidates
        .filter(|name| !held.contains_key(*name))
        .collect();
    loop {
        let found = open.iter().enumerate().find_map(|(position, name)| {
            let bytes = &built.classes.get(*name)?.bytes;
            let used = held.keys().find(|class| references::uses(bytes, class))?;
            Some((
                position,
                format!("uses {}, which waits", used.replace('/', ".")),
            ))
        });
        let Some((position, reason)) = found else {
            return;
        };
        let name = open.swap_remove(position);
        held.insert(name.to_owned(), reason);
    }
}

/// Defines the pending classes pass after pass while each pass defines some, answering the ones it
/// defined. A class the JVM refuses, or one whose supertype never comes, is held.
fn define_pending<'a, T: Target>(
    target: &mut T,
    built: &Built,
    mut pending: Vec<&'a str>,
    loaded: &mut Loaded<T::Class>,
    held: &mut Held,
) -> Vec<&'a str> {
    let mut added = Vec::new();
    let mut missing = BTreeMap::new();
    while !pending.is_empty() {
        let mut retry = Vec::new();
        for name in &pending {
            let Some(class) = built.classes.get(*name) else {
                continue;
            };
            match target.define(name, &class.bytes) {
                Ok(Defined::Added) => added.push(*name),
                Ok(Defined::MissingClass(what)) => {
                    retry.push(*name);
                    missing.insert(*name, what);
                }
                Ok(Defined::Loaded(type_)) => {
                    loaded.insert((*name).to_owned(), vec![type_]);
                }
                Err(failure) => {
                    held.insert(
                        (*name).to_owned(),
                        format!("the JVM refused it: {}", failure.detail),
                    );
                }
            }
        }
        let is_progressing = retry.len() < pending.len();
        pending = retry;
        if !is_progressing {
            break;
        }
    }
    for name in pending {
        let what = missing.remove(name).unwrap_or_default();
        held.insert(
            name.to_owned(),
            format!("needs a class that is not there: {what}"),
        );
    }
    added
}

#[cfg(test)]
#[path = "swap_tests.rs"]
mod tests;
