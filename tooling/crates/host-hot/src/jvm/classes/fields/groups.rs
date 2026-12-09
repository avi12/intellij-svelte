//! The statements a constructor gains. A statement that only does something (an `init` block, a
//! call in a property's initializer) runs when an object is made, so an object that lives never
//! ran one the build adds. Each such statement moves into a group: a class that runs it once for an
//! object, which the constructor calls where the statement stood, and which an object that lived is
//! given the first time one of its fields is used. A group stays for the run, so a build that
//! still has the statement still sends its constructor there.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Reference};
use crate::jvm::classes::fields::bytecode::instructions::opcodes;
use crate::jvm::classes::fields::initial::{
    code_of, effects, payload, Effect, Statement, Wanted, STUB_LENGTH,
};
use crate::jvm::classes::fields::names::{self, GROUPS_ATTRIBUTE};
use crate::jvm::classes::fields::synth::{check_class, group_class};
use crate::jvm::classes::fields::Rewritten;

const HEX: u32 = 16;

/// What reads back the value a constructor parameter was kept in.
pub(super) type Kept<'a> = dyn Fn(u16) -> Option<[u8; 3]> + 'a;

/// A group: the class that runs a statement and the statement.
struct Group {
    class: String,
    payload: String,
}

/// Where in the code of one constructor a group's statement stood.
struct Site {
    method: usize,
    start: usize,
    end: usize,
    hash: u64,
}

/// The statements the running class moved, by what they say.
fn declared(running: &ClassFile) -> BTreeSet<u64> {
    let Some(attribute) = running.attribute(&running.attributes, GROUPS_ATTRIBUTE) else {
        return BTreeSet::new();
    };
    let (pairs, _) = attribute.body.as_chunks::<2>();
    pairs
        .iter()
        .skip(1)
        .filter_map(|&index| running.pool.text(u16::from_be_bytes(index)))
        .filter_map(|text| u64::from_str_radix(text, HEX).ok())
        .collect()
}

fn is_constructor(class: &ClassFile, name: usize) -> bool {
    class
        .methods
        .get(name)
        .and_then(|method| class.signature(method))
        .is_some_and(|found| found.0 == "<init>")
}

/// The statements every constructor of `class` runs, by what they say.
fn effects_of(class: &ClassFile, stores: &[u16], kept: &Kept<'_>) -> Vec<(usize, Vec<Effect>)> {
    let wanted = Wanted {
        is_static: false,
        class,
        setter: u16::MAX,
        stores,
        kept,
    };
    let mut found = Vec::new();
    for (i_method, method) in class.methods.iter().enumerate() {
        let code = is_constructor(class, i_method)
            .then(|| code_of(class, method))
            .flatten();
        if let Some(code) = code {
            found.push((i_method, effects(&wanted, method, &code)));
        }
    }
    found
}

/// What the statement the build adds is made of, as a group; the reason when it cannot be one.
fn group_of(
    owner: &str,
    wanted: &Wanted<'_>,
    code_of_method: usize,
    effect: &Effect,
) -> Result<Group, String> {
    let method = wanted
        .class
        .methods
        .get(code_of_method)
        .ok_or("has a constructor that cannot be read")?;
    let code = code_of(wanted.class, method).ok_or("has a constructor that cannot be read")?;
    let statement: &Statement = effect.statement.as_ref().map_err(Clone::clone)?;
    let moved = payload(wanted, &code, statement)
        .ok_or_else(|| "has a statement too large to move".to_owned())?;
    Ok(Group {
        class: names::group(owner, effect.hash),
        payload: moved,
    })
}

/// Puts a call of the group where its statement stood.
fn stub(class: &mut ClassFile, site: &Site, group: &Group, owner: &str) -> Option<()> {
    let method = class.methods.get(site.method)?;
    let mut code = code_of(class, method)?;
    let wanted = format!("(L{owner};)V");
    let call = class.pool.add_method(Reference {
        owner: &group.class,
        name: "force",
        descriptor: &wanted,
    })?;
    let [high, low] = call.to_be_bytes();
    let place = code.bytes.get_mut(site.start..site.end)?;
    place.fill(opcodes::NOP);
    place.get_mut(..STUB_LENGTH)?.copy_from_slice(&[
        opcodes::ALOAD_0,
        opcodes::INVOKESTATIC,
        high,
        low,
    ]);
    let body = code.write()?;
    let name = class.pool.add_text("Code")?;
    let method = class.methods.get_mut(site.method)?;
    method
        .attributes
        .iter_mut()
        .find(|found| found.name == name)?
        .body = body;
    Some(())
}

/// Lists the statements that moved on the class, for the next build.
fn list(class: &mut ClassFile, hashes: &[u64]) -> Option<()> {
    let mut body = u16::try_from(hashes.len()).ok()?.to_be_bytes().to_vec();
    for hash in hashes {
        let text = class.pool.add_text(&format!("{hash:x}"))?;
        body.extend(text.to_be_bytes());
    }
    let name = class.pool.add_text(GROUPS_ATTRIBUTE)?;
    class.attributes.push(Attribute { name, body });
    Some(())
}

pub(super) struct Needs<'a> {
    pub(super) owner: &'a str,
    /// The class as it ran before this build, if it did.
    pub(super) running: Option<&'a ClassFile>,
    /// Every index through which the class stores any of its fields.
    pub(super) stores: &'a [u16],
    pub(super) kept: &'a Kept<'a>,
}

/// The statements of the constructors that become groups, by hash, with where each stood.
fn chosen(
    needs: &Needs<'_>,
    class: &ClassFile,
    result: &mut Rewritten,
) -> (BTreeMap<u64, Group>, Vec<Site>) {
    let Some(running) = needs.running else {
        return (BTreeMap::new(), Vec::new());
    };
    let moved = declared(running);
    let mut known = moved.clone();
    for (_, found) in effects_of(running, &[], &|_| None) {
        known.extend(found.iter().map(|effect| effect.hash));
    }
    let wanted = Wanted {
        is_static: false,
        class,
        setter: u16::MAX,
        stores: needs.stores,
        kept: needs.kept,
    };
    let (mut groups, mut sites) = (BTreeMap::new(), Vec::new());
    for (i_method, found) in effects_of(class, needs.stores, needs.kept) {
        for effect in found {
            let is_new = !known.contains(&effect.hash);
            let is_wanted = !effect.is_store
                && effect.end - effect.start >= STUB_LENGTH
                && (is_new || moved.contains(&effect.hash));
            if !is_wanted {
                continue;
            }
            match group_of(needs.owner, &wanted, i_method, &effect) {
                Ok(group) => {
                    sites.push(Site {
                        method: i_method,
                        start: effect.start,
                        end: effect.end,
                        hash: effect.hash,
                    });
                    groups.entry(effect.hash).or_insert(group);
                }
                Err(why) => {
                    let dotted = needs.owner.replace('/', ".");
                    result.notes.push(format!(
                        "{dotted} gained a statement in a constructor that {why}: objects that live do not run it"
                    ));
                }
            }
        }
    }
    (groups, sites)
}

/// What moving the statements of a class left it.
pub(super) struct Planned {
    /// The class its fields' uses ask first, when it has a group.
    pub(super) check: Option<String>,
}

/// Moves the statements `class` gained, and answers the class that brings its objects up to date, or
/// none when it has no group.
pub(super) fn plan(
    needs: &Needs<'_>,
    class: &mut ClassFile,
    result: &mut Rewritten,
) -> Option<Planned> {
    let (groups, sites) = chosen(needs, class, result);
    if groups.is_empty() {
        return Some(Planned { check: None });
    }
    let mut order: Vec<u64> = Vec::new();
    for site in &sites {
        let group = groups.get(&site.hash)?;
        stub(class, site, group, needs.owner)?;
        if !order.contains(&site.hash) {
            order.push(site.hash);
        }
    }
    list(class, &order)?;
    let mut classes = Vec::new();
    for hash in &order {
        let group = groups.get(hash)?;
        let bytes = group_class(class.version, &group.class, needs.owner, &group.payload)?;
        result
            .entries
            .insert(format!("{}.class", group.class), bytes);
        classes.push(group.class.clone());
    }
    let check = names::group_check(needs.owner);
    let bytes = check_class(class.version, &check, needs.owner, &classes)?;
    result.entries.insert(format!("{check}.class"), bytes);
    Some(Planned { check: Some(check) })
}
