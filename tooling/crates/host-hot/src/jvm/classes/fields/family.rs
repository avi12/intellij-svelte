//! An interface that comes under a new name, and still answers to its first one. The JVM redefines
//! no interface's members, so a reshaped interface `p/I` comes as `p/I$$v1`, but a class that
//! implements it cannot change what it implements, and an object made before the swap implements
//! only `p/I`. So `p/I` stays the name of the type in every class, descriptor and check, and the new
//! version extends it: its static members, and the instance methods only it declares, are reached
//! through the version that has them, and what is new implements the new version, hence the old one.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::bytecode::class_file::ClassFile;
use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::{parse, Member, ACC_INTERFACE, ACC_STATIC};
use crate::jvm::classes::version::{versioned_name, Renames};

const NEST_HOST: &str = "NestHost";

/// One version of an interface with the members its class declares.
type Version = (String, BTreeMap<Member, u16>);

/// The versions of one interface, the first being the one the JVM loaded first and the last the one
/// built now.
struct Family {
    source: String,
    versions: Vec<Version>,
}

impl Family {
    fn latest(&self) -> Option<&str> {
        self.versions.last().map(|(name, _)| name.as_str())
    }

    /// The version a member is reached through: the newest for a static one, and for an instance
    /// one the oldest that declares it, since an object that lives implements that one.
    fn owner_of(&self, name: &str, descriptor: &str) -> Option<&str> {
        let wanted = Member {
            name: name.to_owned(),
            descriptor: descriptor.to_owned(),
        };
        let (latest, members) = self.versions.last()?;
        if members
            .get(&wanted)
            .is_some_and(|access| access & ACC_STATIC != 0)
        {
            return Some(latest);
        }
        let (oldest, _) = self
            .versions
            .iter()
            .find(|(_, members)| members.contains_key(&wanted))?;
        Some(oldest)
    }

    /// The class the version is made from: it extends the first version and the one before it.
    fn becomes_latest(&self, class: &mut ClassFile) -> Option<()> {
        class.this = class.pool.add_class(self.latest()?)?;
        let earlier = self.versions.iter().rev().skip(1);
        let kept = self.versions.first().into_iter().chain(earlier.take(1));
        let latest = self.latest()?;
        for (name, _) in kept.filter(|(name, _)| name != latest) {
            let interface = class.pool.add_class(name)?;
            if !class.interfaces.contains(&interface) {
                class.interfaces.push(interface);
            }
        }
        Some(())
    }

    /// Edits the class file of another class, or of a class nested in the interface; whether it
    /// changed.
    fn follow(&self, class: &mut ClassFile, is_new: bool) -> Option<bool> {
        let latest = self.latest()?.to_owned();
        let mut is_changed = false;
        if is_new {
            // What is made from now on is an instance of the newest version, so of every older one
            for i_place in 0..class.interfaces.len() {
                let named = class
                    .interfaces
                    .get(i_place)
                    .and_then(|i_class| class.pool.class(*i_class));
                let is_named_source = named == Some(self.source.as_str());
                if is_named_source {
                    let newest = class.pool.add_class(&latest)?;
                    *class.interfaces.get_mut(i_place)? = newest;
                    is_changed = true;
                }
            }
        }
        let nested_host = class.attributes.iter().position(|attribute| {
            let is_host = class.pool.text(attribute.name) == Some(NEST_HOST);
            let named = attribute
                .body
                .first_chunk::<2>()
                .and_then(|index| class.pool.class(u16::from_be_bytes(*index)));
            is_host && named == Some(self.source.as_str())
        });
        if let Some(place) = nested_host {
            let newest = class.pool.add_class(&latest)?;
            class.attributes.get_mut(place)?.body = newest.to_be_bytes().to_vec();
            is_changed = true;
        }
        let retargeted = class.pool.retarget_owners(&|used| {
            let is_ours = used.owner == self.source;
            let owner = self.owner_of(used.name, used.descriptor)?;
            (is_ours && owner != self.source).then(|| owner.to_owned())
        })?;
        Some(is_changed || retargeted)
    }
}

/// The interfaces that answer to their first name, each with its versions.
#[derive(Default)]
pub(in crate::jvm::classes) struct Families(BTreeMap<String, Family>);

impl Families {
    /// The renamed interfaces among `built`, with the versions `running` has of them.
    pub(in crate::jvm::classes) fn read(
        running: &Entries,
        built: &Entries,
        renames: &Renames,
    ) -> Self {
        let declared = |entries: &Entries, name: &str| {
            let class = parse(entries.get(&format!("{name}.class"))?)?;
            Some((class.shape.access, class.shape.members))
        };
        let families = renames.versions().filter_map(|(source, version)| {
            let (access, latest) = declared(built, source)?;
            let is_access_acc_interface = access & ACC_INTERFACE == 0;
            if is_access_acc_interface {
                return None;
            }
            let older = (0..version).filter_map(|number| {
                let is_number = number == 0;
                let name = if is_number {
                    source.to_owned()
                } else {
                    versioned_name(source, number)
                };
                let (_, members) = declared(running, &name)?;
                Some((name, members))
            });
            let mut versions: Vec<Version> = older.collect();
            versions.push((versioned_name(source, version), latest));
            let family = Family {
                source: source.to_owned(),
                versions,
            };
            Some((source.to_owned(), family))
        });
        Self(families.collect())
    }

    /// The names that keep standing for the type.
    pub(in crate::jvm::classes) fn sources(&self) -> BTreeSet<String> {
        self.0.keys().cloned().collect()
    }

    /// Makes of each renamed interface of the jar, which `rename_all` left under its name, the
    /// newest version, and points what names a member at the version that has it.
    pub(in crate::jvm::classes) fn apply(&self, entries: &mut Entries, running: &Entries) {
        if self.0.is_empty() {
            return;
        }
        let keys: Vec<String> = entries.keys().cloned().collect();
        for key in keys {
            let Some(name) = class_name(&key) else {
                continue;
            };
            let own = self.0.get(name);
            let Some(mut class) = entries.get(&key).and_then(|bytes| ClassFile::read(bytes)) else {
                continue;
            };
            let is_new = !running.contains_key(&key);
            let mut is_changed = false;
            if let Some(family) = own {
                is_changed |= family.becomes_latest(&mut class).is_some();
            }
            for family in self.0.values() {
                is_changed |= family.follow(&mut class, is_new && own.is_none()) == Some(true);
            }
            let renamed = own
                .and_then(Family::latest)
                .map(|latest| format!("{latest}.class"));
            let Some(written) = is_changed.then(|| class.write()).flatten() else {
                continue;
            };
            if let Some(renamed) = renamed {
                entries.remove(&key);
                entries.insert(renamed, written);
            } else {
                entries.insert(key, written);
            }
        }
    }
}

#[cfg(test)]
mod tests;
