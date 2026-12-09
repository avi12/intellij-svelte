//! Which methods of a build the running classes have no slot for, and how each is then reached.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::bytecode::class_file::{ClassFile, Reference};
use crate::jvm::classes::fields::bytecode::instructions::opcodes;
use crate::jvm::classes::fields::methods::ctor::{self, Ctors};
use crate::jvm::classes::fields::methods::index::{Declared, Index, Signature};
use crate::jvm::classes::fields::names::{self, GENERATED_MARK, RUNTIME_PACKAGE};
use crate::jvm::classes::fields::plan::{Classes, Key};
use crate::jvm::classes::fields::PlatformOverride;
use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::{ACC_ABSTRACT, ACC_PRIVATE, ACC_STATIC};

/// What decides how a method is linked, and so whether a running slot can take it.
const LINKAGE: u16 = ACC_PRIVATE | ACC_STATIC;

/// A class and one of its methods.
pub(super) type Method = (String, Signature);

/// The generated class a call is sent to, and what its `call` takes.
#[derive(Debug, Clone)]
pub(super) struct Side {
    pub(super) class: String,
    pub(super) descriptor: String,
}

#[derive(Debug, Default)]
pub(in crate::jvm::classes::fields) struct Moves {
    pub(super) index: Index,
    /// The running classes that are also built, as they run.
    pub(super) running: BTreeMap<String, Declared>,
    /// The bodies a call may run without dispatch: new methods, and those dispatch took over.
    pub(super) direct: BTreeSet<Method>,
    /// By root class and method, the classes whose body the dispatch may pick.
    pub(super) families: BTreeMap<Method, BTreeSet<String>>,
    /// The new virtual methods, each with the root of its family.
    pub(super) members: BTreeMap<Method, String>,
    /// Running methods whose body becomes the dispatch of their family.
    pub(super) stubbed: BTreeSet<Method>,
    /// Classes with a new method nothing can reach, with why.
    pub(super) blocked: BTreeMap<String, String>,
    /// The new methods that override one the platform calls, which its caller reaches through the
    /// runtime (`HotOverrides`) and not through the class.
    pub(super) platform: BTreeSet<Method>,
    /// The constructors the running classes lack, which are made through a factory.
    pub(super) ctors: Ctors,
}

/// `(Lp/C;I)V` for `(I)V` of the class `p/C`.
pub(super) fn received(owner: &str, descriptor: &str) -> String {
    descriptor.replacen('(', &format!("(L{owner};"), 1)
}

pub(super) fn direct_side(index: &Index, method: &Method) -> Side {
    let (owner, (name, descriptor)) = method;
    let is_static = index
        .classes
        .get(owner)
        .and_then(|class| class.methods.get(&method.1))
        .is_some_and(|access| access & ACC_STATIC != 0);
    Side {
        class: names::moved(owner, 'm', name, descriptor),
        descriptor: if is_static {
            descriptor.clone()
        } else {
            received(owner, descriptor)
        },
    }
}

pub(super) fn family_side(root: &str, signature: &Signature) -> Side {
    let (name, descriptor) = signature;
    Side {
        class: names::moved(root, 'v', name, descriptor),
        descriptor: received(root, descriptor),
    }
}

fn is_plugin_class(name: &str) -> bool {
    !name.starts_with(RUNTIME_PACKAGE) && !name.contains(GENERATED_MARK) && !name.ends_with("-info")
}

impl Moves {
    /// The methods of `built` that `running` lacks, or links another way.
    fn added(&self, shortcuts: &BTreeSet<Key>) -> Vec<Method> {
        let mut found = Vec::new();
        for (owner, before) in &self.running {
            let Some(class) = self.index.classes.get(owner) else {
                continue;
            };
            for (signature, access) in &class.methods {
                let is_initializer = signature.0.starts_with('<');
                let is_kept = before
                    .methods
                    .get(signature)
                    .is_some_and(|old| old & LINKAGE == access & LINKAGE);
                let key = (owner.clone(), signature.0.clone(), signature.1.clone());
                let is_gone = shortcuts.contains(&key);
                if !(is_initializer || is_kept || is_gone) {
                    found.push((owner.clone(), signature.clone()));
                }
            }
        }
        found
    }

    /// The nearest plugin supertype whose running method an override of `signature` would take
    /// over from.
    fn dispatched_from(&self, owner: &str, signature: &Signature) -> Option<String> {
        self.index
            .ancestors(owner)
            .into_iter()
            .find(|name| {
                self.running
                    .get(*name)
                    .is_some_and(|class| class.is_virtual(signature))
            })
            .map(str::to_owned)
    }

    fn add_virtual(&mut self, method: Method, new: &BTreeSet<Method>) {
        let (owner, signature) = &method;
        let is_abstract = self
            .index
            .classes
            .get(owner)
            .and_then(|class| class.methods.get(signature))
            .is_some_and(|access| access & ACC_ABSTRACT != 0);
        if let Some(base) = self.dispatched_from(owner, signature) {
            let family = (base.clone(), signature.clone());
            let entries = self.families.entry(family.clone()).or_default();
            entries.insert(owner.clone());
            entries.insert(base);
            self.direct.insert(family.clone());
            self.stubbed.insert(family);
            self.direct.insert(method);
            return;
        }
        let is_platform = !is_abstract && self.index.is_outside_override(owner, signature);
        if is_platform {
            self.platform.insert(method.clone());
        }
        let root = self
            .index
            .ancestors(owner)
            .into_iter()
            .rfind(|name| new.contains(&((*name).to_owned(), signature.clone())))
            .unwrap_or(owner)
            .to_owned();
        let entries = self
            .families
            .entry((root.clone(), signature.clone()))
            .or_default();
        if !is_abstract {
            entries.insert(owner.clone());
            self.direct.insert(method.clone());
        }
        self.members.insert(method, root);
    }

    /// `shortcuts` are the methods the field rewrite takes away itself.
    pub(in crate::jvm::classes::fields) fn planned(
        classes: &Classes,
        built: &Entries,
        running: &Entries,
        shortcuts: &BTreeSet<Key>,
        contributed: &BTreeSet<String>,
    ) -> Self {
        let mut moves = Self {
            index: Index::built(classes, built),
            running: running
                .iter()
                .filter_map(|(entry, bytes)| {
                    let name = class_name(entry)?;
                    let is_wanted = is_plugin_class(name) && classes.contains_key(name);
                    let class = is_wanted.then(|| ClassFile::read(bytes)).flatten()?;
                    Some((name.to_owned(), Declared::read(&class)))
                })
                .collect(),
            ..Self::default()
        };
        moves.ctors = ctor::plan(classes, &moves.running, contributed);
        let added = moves.added(shortcuts);
        let new: BTreeSet<Method> = added.iter().cloned().collect();
        for method in added {
            let is_virtual = moves
                .index
                .classes
                .get(&method.0)
                .is_some_and(|class| class.is_virtual(&method.1));
            if is_virtual {
                moves.add_virtual(method, &new);
            } else {
                moves.direct.insert(method);
            }
        }
        moves
    }

    /// What the runtime registers for the methods the platform calls: each by the root of its
    /// family, which is where the dispatch over the receiver's class starts.
    pub(super) fn platform_overrides(&self) -> Vec<PlatformOverride> {
        let roots: BTreeSet<Method> = self
            .platform
            .iter()
            .filter_map(|method| Some((self.members.get(method)?.clone(), method.1.clone())))
            .collect();
        roots
            .into_iter()
            .map(|(root, signature)| {
                let side = family_side(&root, &signature);
                PlatformOverride {
                    root,
                    name: signature.0,
                    descriptor: signature.1,
                    side: side.class,
                    side_descriptor: side.descriptor,
                }
            })
            .collect()
    }

    /// Where an invoke of `called` now goes, if the running JVM could not take it as it is.
    pub(super) fn side_of(&self, opcode: u8, called: Reference<'_>) -> Option<Side> {
        let is_exact = matches!(opcode, opcodes::INVOKESPECIAL | opcodes::INVOKESTATIC);
        let is_dispatched = matches!(opcode, opcodes::INVOKEVIRTUAL | opcodes::INVOKEINTERFACE);
        if !(is_exact || is_dispatched) {
            return None;
        }
        let signature = (called.name.to_owned(), called.descriptor.to_owned());
        let declaring = self.index.declaring(called.owner, &signature)?.to_owned();
        let method = (declaring, signature);
        if is_dispatched {
            if let Some(root) = self.members.get(&method) {
                return Some(family_side(root, &method.1));
            }
            let is_virtual = self
                .index
                .classes
                .get(&method.0)
                .is_some_and(|class| class.is_virtual(&method.1));
            if is_virtual {
                return None;
            }
        }
        self.direct
            .contains(&method)
            .then(|| direct_side(&self.index, &method))
    }
}
