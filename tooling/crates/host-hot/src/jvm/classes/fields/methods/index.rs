//! What each class of a jar declares, so that a call can be resolved as the JVM resolves it.

use std::collections::{BTreeMap, BTreeSet, VecDeque};

use crate::jvm::classes::fields::bytecode::class_file::ClassFile;
use crate::jvm::classes::fields::plan::Classes;
use crate::jvm::classes::jar::Entries;
use crate::jvm::classes::parse::{ACC_PRIVATE, ACC_STATIC};

/// The resource a development build writes (`host/build.gradle.kts`): a line of class, name and
/// descriptor for each method a supertype from outside the plugin lets a class override.
pub(super) const OVERRIDES_FILE: &str = "intellij-svelte-overrides.txt";
/// What the list says of a class whose supertypes the build could not read.
const UNKNOWN: &str = "*";
const OBJECT: &str = "java/lang/Object";

/// A method by name and descriptor.
pub(super) type Signature = (String, String);

#[derive(Debug, Default)]
pub(super) struct Declared {
    pub(super) version: u32,
    /// The superclass first, then the interfaces.
    pub(super) supertypes: Vec<String>,
    pub(super) methods: BTreeMap<Signature, u16>,
    pub(super) fields: BTreeSet<Signature>,
}

impl Declared {
    pub(super) fn read(class: &ClassFile) -> Self {
        let signature = |(name, descriptor): (&str, &str)| (name.to_owned(), descriptor.to_owned());
        Self {
            version: class.version,
            supertypes: std::iter::once(class.parent)
                .chain(class.interfaces.iter().copied())
                .filter_map(|index| class.pool.class(index).map(str::to_owned))
                .collect(),
            methods: class
                .methods
                .iter()
                .filter_map(|method| Some((signature(class.signature(method)?), method.access)))
                .collect(),
            fields: class
                .fields
                .iter()
                .filter_map(|field| class.signature(field).map(signature))
                .collect(),
        }
    }

    /// Whether the method is dispatched on the receiver.
    pub(super) fn is_virtual(&self, signature: &Signature) -> bool {
        self.methods
            .get(signature)
            .is_some_and(|access| access & (ACC_PRIVATE | ACC_STATIC) == 0)
    }
}

#[derive(Debug, Default)]
pub(super) struct Index {
    pub(super) classes: BTreeMap<String, Declared>,
    /// Nothing when the build wrote no list.
    overrides: Option<BTreeSet<(String, Signature)>>,
}

fn overrides_in(entries: &Entries) -> Option<BTreeSet<(String, Signature)>> {
    let text = std::str::from_utf8(entries.get(OVERRIDES_FILE)?).ok()?;
    let found = text.lines().filter_map(|line| {
        let mut words = line.split(' ');
        let class = words.next()?.to_owned();
        Some((class, (words.next()?.to_owned(), words.next()?.to_owned())))
    });
    Some(found.collect())
}

impl Index {
    pub(super) fn built(classes: &Classes, entries: &Entries) -> Self {
        Self {
            classes: classes
                .iter()
                .map(|(name, class)| (name.clone(), Declared::read(class)))
                .collect(),
            overrides: overrides_in(entries),
        }
    }

    /// The plugin's own supertypes of `name`, nearest first.
    pub(super) fn ancestors(&self, name: &str) -> Vec<&str> {
        let mut found: Vec<&str> = Vec::new();
        let mut queue: VecDeque<&str> = self
            .classes
            .get(name)
            .into_iter()
            .flat_map(|class| class.supertypes.iter().map(String::as_str))
            .collect();
        while let Some(next) = queue.pop_front() {
            let Some((key, class)) = self.classes.get_key_value(next) else {
                continue;
            };
            if found.contains(&key.as_str()) {
                continue;
            }
            found.push(key);
            queue.extend(class.supertypes.iter().map(String::as_str));
        }
        found
    }

    /// The class whose declaration a use of the method on `owner` reaches.
    pub(super) fn declaring(&self, owner: &str, signature: &Signature) -> Option<&str> {
        let (own, _) = self.classes.get_key_value(owner)?;
        std::iter::once(own.as_str())
            .chain(self.ancestors(owner))
            .find(|name| {
                self.classes
                    .get(*name)
                    .is_some_and(|class| class.methods.contains_key(signature))
            })
    }

    /// Whether the platform, or the JDK, may call the method on an object of `name`.
    pub(super) fn is_outside_override(&self, name: &str, signature: &Signature) -> bool {
        if let Some(listed) = &self.overrides {
            let unknown = (UNKNOWN.to_owned(), UNKNOWN.to_owned());
            return [signature.clone(), unknown]
                .into_iter()
                .any(|found| listed.contains(&(name.to_owned(), found)));
        }
        std::iter::once(name)
            .chain(self.ancestors(name))
            .filter_map(|found| self.classes.get(found))
            .flat_map(|class| &class.supertypes)
            .any(|found| found != OBJECT && !self.classes.contains_key(found))
    }
}
