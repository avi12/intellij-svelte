//! The members of a class as TypeScript: the methods an instance is called with, the statics, and
//! what a listener of it may implement.

use std::collections::{HashSet, VecDeque};

use indexmap::IndexMap;

use crate::bridge::select::{Covered, CoveredClass};
use crate::bridge::ts_type::{Classes, Reference, Renderer};
use crate::error::{Error, Result};
use crate::extensions::jvm::signature::{parse_method_signature, Interner, MethodSignature};
use crate::javascript::collate::locale_compare;
use crate::metadata::{ApiStatus, ModelMember, ModelType};

pub(crate) const CONSTRUCTOR: &str = "<init>";
const CLASS_INITIALIZER: &str = "<clinit>";
const RESERVED_PARAMETERS: [&str; 10] = [
    "default", "function", "class", "new", "delete", "in", "var", "let", "enum", "this",
];

/// The rendered overloads of each member name of a class: one text per distinct signature.
pub(crate) type MemberTexts = IndexMap<String, Vec<String>>;

/// The texts of some members, and the classes they name.
pub(crate) struct Rendered<'a, 'm> {
    pub(crate) texts: MemberTexts,
    pub(crate) references: Vec<Reference<'a, 'm>>,
}

/// Whether a member crosses the bridge: not internal, not override-only (the host refuses both),
/// not a Kotlin suspend.
fn is_callable(member: &ModelMember) -> bool {
    let is_hidden = member.api_status.contains(&ApiStatus::Internal)
        || member.api_status.contains(&ApiStatus::OverrideOnly);
    let is_compiler_made = member.name.contains('$') || member.name == CLASS_INITIALIZER;
    let is_synthetic = member.name != CONSTRUCTOR && is_compiler_made;
    !is_hidden && !is_synthetic && !member.is_suspend
}

/// The callable members of a class, by name and then descriptor.
pub(crate) fn callable_members(found: &ModelType) -> Vec<&ModelMember> {
    let mut members: Vec<&ModelMember> = found
        .members
        .iter()
        .filter(|member| is_callable(member))
        .collect();
    members.sort_by(|left, right| {
        locale_compare(&left.name, &right.name)
            .then_with(|| locale_compare(&left.jvm_descriptor, &right.jvm_descriptor))
    });
    members
}

fn instance_members(found: &ModelType) -> impl Iterator<Item = &ModelMember> {
    callable_members(found)
        .into_iter()
        .filter(|member| !member.is_static && member.name != CONSTRUCTOR)
}

// Kotlin names a synthetic setter parameter `<set-?>`: anything that is not a plain identifier gets
// a positional name
fn is_identifier(name: &str) -> bool {
    let is_part = |character: char| character.is_ascii_alphanumeric() || "_$".contains(character);
    let starts_well = name.starts_with(|first: char| !first.is_ascii_digit());
    starts_well && name.chars().all(is_part)
}

fn positional(index: usize) -> String {
    format!("arg{index}")
}

fn parameter_names(member: &ModelMember, count: usize) -> Vec<String> {
    let is_described = member.parameters.len() == count;
    let names: Vec<String> = (0..count)
        .map(|index| {
            member
                .parameters
                .get(index)
                .filter(|_| is_described)
                .and_then(|parameter| parameter.name.as_deref())
                .filter(|name| !RESERVED_PARAMETERS.contains(name) && is_identifier(name))
                .map_or_else(|| positional(index), str::to_owned)
        })
        .collect();
    let distinct: HashSet<&str> = names.iter().map(String::as_str).collect();
    let is_unique = distinct.len() == names.len();
    if is_unique {
        return names;
    }
    (0..count).map(positional).collect()
}

fn signature_of(member: &ModelMember, names: &mut Interner) -> Result<MethodSignature> {
    let text = member
        .signature
        .as_deref()
        .unwrap_or(&member.jvm_descriptor);
    parse_method_signature(text, names)
        .map_err(|reason| Error::Build(format!("the member {}: {reason}", member.name)))
}

fn render_parameters(
    member: &ModelMember,
    signature: &MethodSignature,
    renderer: &mut Renderer<'_, '_>,
    is_parameter: bool,
) -> String {
    let count = signature.parameters.len();
    let is_described = member.parameters.len() == count;
    let parameters: Vec<String> = signature
        .parameters
        .iter()
        .zip(parameter_names(member, count))
        .enumerate()
        .map(|(index, (jvm_type, name))| {
            let is_nullable = is_described && member.is_parameter_nullable(index);
            let type_text = renderer.render(jvm_type, is_parameter);
            let or_null = if is_nullable { " | null" } else { "" };
            format!("{name}: {type_text}{or_null}")
        })
        .collect();
    parameters.join(", ")
}

fn status_comment(member: &ModelMember) -> &'static str {
    let is_deprecated = member.api_status.contains(&ApiStatus::Deprecated)
        || member.api_status.contains(&ApiStatus::Obsolete);
    if is_deprecated {
        return "  /** @deprecated */\n";
    }
    if member.api_status.contains(&ApiStatus::Experimental) {
        return "  /** @experimental */\n";
    }
    ""
}

/// A method of an instance, or a static, or a constructor (`new`, answering the class itself), as a
/// call.
pub(crate) fn render_method(
    member: &ModelMember,
    renderer: &mut Renderer<'_, '_>,
    names: &mut Interner,
    own_identifier: &str,
) -> Result<String> {
    let signature = signature_of(member, names)?;
    let parameters = render_parameters(member, &signature, renderer, true);
    let is_constructor = member.name == CONSTRUCTOR;
    let result = if is_constructor {
        own_identifier.to_owned()
    } else {
        renderer.render(&signature.result, false)
    };
    let is_nullable = member.is_return_nullable == Some(true) && !is_constructor;
    let or_null = if is_nullable { " | null" } else { "" };
    // Quoted: a bare `new()` in an interface is a construct signature, which no object property has
    let name = if is_constructor {
        "\"new\""
    } else {
        &member.name
    };
    let status = status_comment(member);
    Ok(format!(
        "{status}  {name}({parameters}): Promise<{result}{or_null}>;"
    ))
}

fn add(texts: &mut MemberTexts, name: &str, text: String) {
    let list = texts.entry(name.to_owned()).or_default();
    if !list.contains(&text) {
        list.push(text);
    }
}

/// What an instance of a class can be called with.
pub(crate) fn instance_texts<'a, 'm>(
    covered: &CoveredClass<'m>,
    classes: Classes<'a, 'm>,
) -> Result<Rendered<'a, 'm>> {
    let mut renderer = Renderer::new(classes);
    let mut names = Interner::default();
    let mut texts = MemberTexts::new();
    for member in instance_members(covered.found) {
        let text = render_method(member, &mut renderer, &mut names, &covered.identifier)?;
        add(&mut texts, &member.name, text);
    }
    Ok(Rendered {
        texts,
        references: renderer.references,
    })
}

/// What a listener of a class may implement: the IDE calls the method and takes no answer.
pub(crate) fn event_texts<'a, 'm>(
    covered: &CoveredClass<'m>,
    classes: Classes<'a, 'm>,
) -> Result<Rendered<'a, 'm>> {
    let mut renderer = Renderer::new(classes);
    let mut names = Interner::default();
    let mut texts = MemberTexts::new();
    for member in instance_members(covered.found) {
        let signature = signature_of(member, &mut names)?;
        let parameters = render_parameters(member, &signature, &mut renderer, false);
        let text = format!("  {}({parameters}): void;", member.name);
        add(&mut texts, &member.name, text);
    }
    Ok(Rendered {
        texts,
        references: renderer.references,
    })
}

/// The classes with typings that a class extends, directly or not, each once, nearest first.
pub(crate) fn super_closure<'a, 'm>(
    covered: &CoveredClass<'m>,
    all: &'a Covered<'m>,
) -> Vec<&'a CoveredClass<'m>> {
    let mut found: IndexMap<&str, &CoveredClass<'m>> = IndexMap::new();
    let mut queue: VecDeque<&str> = covered
        .found
        .super_types
        .iter()
        .map(String::as_str)
        .collect();
    while let Some(name) = queue.pop_front() {
        let Some((&key, target)) = all.get_key_value(name) else {
            continue;
        };
        if found.insert(key, target).is_none() {
            queue.extend(target.found.super_types.iter().map(String::as_str));
        }
    }
    found.into_values().collect()
}

/// Whether extending the typed supertypes would make TypeScript refuse the interface: two of the
/// classes in the hierarchy give the same member name different signatures.
pub(crate) fn is_conflicting(sources: &[&MemberTexts]) -> bool {
    let mut seen: IndexMap<&str, Vec<&str>> = IndexMap::new();
    sources
        .iter()
        .flat_map(|source| source.iter())
        .any(|(name, texts)| {
            let mut variant: Vec<&str> = texts.iter().map(String::as_str).collect();
            variant.sort_unstable();
            if let Some(first) = seen.get(name.as_str()) {
                return *first != variant;
            }
            seen.insert(name, variant);
            false
        })
}

/// Every overload of every name across the sources, once each.
pub(crate) fn merge_texts<'t>(sources: impl IntoIterator<Item = &'t MemberTexts>) -> MemberTexts {
    let mut merged = MemberTexts::new();
    for (name, texts) in sources.into_iter().flatten() {
        for text in texts {
            add(&mut merged, name, text.clone());
        }
    }
    merged
}

/// The texts as lines, by member name.
pub(crate) fn lines(texts: &MemberTexts) -> impl Iterator<Item = &str> {
    let mut entries: Vec<(&String, &Vec<String>)> = texts.iter().collect();
    entries.sort_by(|(left, _), (right, _)| locale_compare(left, right));
    entries
        .into_iter()
        .flat_map(|(_, texts)| texts.iter().map(String::as_str))
}
