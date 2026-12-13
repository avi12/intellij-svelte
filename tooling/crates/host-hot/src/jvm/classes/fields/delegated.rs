//! The array Kotlin keeps of a class's delegated properties. Its entries are numbered by the
//! order of the properties, so a build that adds one gives every use another index, and the array
//! the running class made would be short. Its name says what the class holds, so a build that
//! changes the class has the array made again, as a field the running class never had.

use std::cell::RefCell;
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash as _, Hasher as _};

use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::rewrite_texts;

/// What Kotlin calls the array.
pub(super) const ARRAY: &str = "$$delegatedProperties";

/// What Kotlin calls a field that holds a `by lazy` delegate, after the property's name.
const LAZY_SUFFIX: &str = "$delegate";
/// The type of a `by lazy` delegate field.
const LAZY_TYPE: &str = "Lkotlin/Lazy;";
/// Where the type of the host's `HostSettings.derived` delegate starts, before the package a
/// plugin's copy of the host moves it to.
const HOST_TYPE_PREFIX: &str = "Lcom/avi12/intellijsvelte/";
/// Where the type of the host's `HostSettings.derived` delegate ends: a cache of a value read
/// from the settings, which computes it again on the first read.
const DERIVED_SETTING_SUFFIX: &str = "/ide/DerivedSetting;";

/// Whether a delegate of this type only caches what it computes on the first read.
fn is_recomputed(descriptor: &str) -> bool {
    descriptor == LAZY_TYPE
        || (descriptor.starts_with(HOST_TYPE_PREFIX)
            && descriptor.ends_with(DERIVED_SETTING_SUFFIX))
}

/// Whether a field holds only what the next class derives again: the array of delegated
/// properties (named after the class once versioned), or a `by lazy` or `HostSettings.derived`
/// delegate, which computes its value on the first read. A delegate of another type may keep a
/// value of its own.
pub(in crate::jvm::classes) fn is_derived(name: &str, descriptor: &str) -> bool {
    name.starts_with(ARRAY) || (name.ends_with(LAZY_SUFFIX) && is_recomputed(descriptor))
}

/// Every text of a class's constant pool, in order.
fn texts_of(bytes: &[u8]) -> Vec<String> {
    let seen = RefCell::new(Vec::new());
    let record = |text: &str| {
        seen.borrow_mut().push(text.to_owned());
        None
    };
    rewrite_texts(bytes, &record);
    seen.into_inner()
}

/// The jar with the array of each class that has one named by what the class says.
pub(super) fn versioned(built: &Entries) -> Entries {
    let mut entries = built.clone();
    for (entry, bytes) in built {
        if class_name(entry).is_none() {
            continue;
        }
        let mut texts = texts_of(bytes);
        if !texts.iter().any(|text| text == ARRAY) {
            continue;
        }
        texts.sort();
        let mut hasher = DefaultHasher::new();
        texts.hash(&mut hasher);
        let renamed = format!("{ARRAY}{:016x}", hasher.finish());
        let rename = |text: &str| (text == ARRAY).then(|| renamed.clone());
        if let Some(written) = rewrite_texts(bytes, &rename) {
            entries.insert(entry.clone(), written);
        }
    }
    entries
}
