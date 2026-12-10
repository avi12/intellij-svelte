//! The module of one covered class: an interface for its instances (each method a call that answers
//! a promise), and, when it has statics, a constructor or a listener topic, an object of the same
//! name that makes those calls. An interface extends the typed classes it extends, unless they
//! disagree on a member, and then it holds all their members.

use std::collections::HashMap;

use indexmap::{IndexMap, IndexSet};
use serde::Serialize;

use crate::bridge::members::{
    callable_members, event_texts, is_conflicting, lines, merge_texts, render_method,
    super_closure, MemberTexts, Rendered, CONSTRUCTOR,
};
use crate::bridge::select::CoveredClass;
use crate::bridge::style::ImportStyle;
use crate::bridge::ts_type::{Classes, Reference, Renderer};
use crate::error::Result;
use crate::extensions::jvm::signature::Interner;
use crate::javascript::collate::locale_compare;
use crate::javascript::value::quoted;
use crate::metadata::{ModelMember, TypeKind};

/// Where a topic's listeners are registered.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum TopicScope {
    Project,
    Application,
}

/// A listener topic of the model, which the class of its listener interface exposes as `TOPIC`.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TopicSpec<'m> {
    pub(crate) topic_class: &'m str,
    pub(crate) topic_field: &'m str,
    pub(crate) listener_class: &'m str,
    pub(crate) scope: TopicScope,
}

/// What every module is rendered from.
pub(crate) struct Shared<'a, 'm> {
    pub(crate) classes: Classes<'a, 'm>,
    /// What an instance of each covered class can be called with, rendered once.
    pub(crate) instances: HashMap<&'m str, Rendered<'a, 'm>>,
    pub(crate) style: ImportStyle,
    pub(crate) build: &'m str,
    pub(crate) is_overload_pinned: bool,
}

/// The classes a module imports, by identifier: of two that share one, the later named wins.
struct Imports<'a, 'm> {
    own_identifier: &'a str,
    by_identifier: IndexMap<&'a str, Reference<'a, 'm>>,
}

impl<'a, 'm> Imports<'a, 'm> {
    fn add(&mut self, references: &[Reference<'a, 'm>]) {
        for reference in references {
            let identifier = reference.target.identifier.as_str();
            let is_other = identifier != self.own_identifier;
            if is_other {
                self.by_identifier.insert(identifier, *reference);
            }
        }
    }

    fn render(&self, from: &str, style: ImportStyle) -> Vec<String> {
        let mut entries: Vec<(&&str, &Reference<'a, 'm>)> = self.by_identifier.iter().collect();
        entries.sort_by(|(left, _), (right, _)| locale_compare(left, right));
        entries
            .into_iter()
            .map(|(identifier, reference)| {
                let specifier =
                    style.specifier(from, &reference.target.path, reference.is_external);
                format!("import type {{ {identifier} }} from \"{specifier}\";")
            })
            .collect()
    }
}

/// The text of a module, and whether it also exports a value (else it is types only).
pub(crate) struct ClassFile {
    pub(crate) text: String,
    pub(crate) has_value: bool,
}

/// The interface of a class's instances: what it extends, and its lines.
struct Instance<'a> {
    extends: Vec<&'a str>,
    body: Vec<String>,
}

fn render_instance<'a, 'm>(
    covered: &'a CoveredClass<'m>,
    supers: &[&'a CoveredClass<'m>],
    shared: &Shared<'a, 'm>,
    imports: &mut Imports<'a, 'm>,
) -> Instance<'a> {
    let rendered = |found: &CoveredClass<'m>| shared.instances.get(found.found.name.as_str());
    let own = rendered(covered);
    let inherited: Vec<&Rendered<'a, 'm>> =
        supers.iter().filter_map(|found| rendered(found)).collect();
    if let Some(own) = own {
        imports.add(&own.references);
    }
    let sources: Vec<&MemberTexts> = own
        .into_iter()
        .chain(inherited.iter().copied())
        .map(|found| &found.texts)
        .collect();
    let mut extends = vec!["JavaObject"];
    let is_flattened = !supers.is_empty() && is_conflicting(&sources);
    if is_flattened {
        for parent in &inherited {
            imports.add(&parent.references);
        }
        let merged = merge_texts(sources);
        return Instance {
            extends,
            body: lines(&merged).map(str::to_owned).collect(),
        };
    }
    for super_name in &covered.found.super_types {
        let Some(reference) = shared.classes.find(super_name) else {
            continue;
        };
        let parent = reference.target.identifier.as_str();
        imports.by_identifier.insert(parent, reference);
        extends.push(parent);
    }
    let body = own.map_or_else(Vec::new, |found| {
        lines(&found.texts).map(str::to_owned).collect()
    });
    Instance { extends, body }
}

fn render_events<'a, 'm>(
    covered: &'a CoveredClass<'m>,
    supers: &[&'a CoveredClass<'m>],
    shared: &Shared<'a, 'm>,
    imports: &mut Imports<'a, 'm>,
) -> Result<Vec<String>> {
    let events = std::iter::once(covered)
        .chain(supers.iter().copied())
        .map(|found| event_texts(found, shared.classes))
        .collect::<Result<Vec<_>>>()?;
    for found in &events {
        imports.add(&found.references);
    }
    let merged = merge_texts(events.iter().map(|found| &found.texts));
    let name = &covered.found.name;
    let mut text = vec![
        String::new(),
        format!("/** What a listener of `{name}` may implement. */"),
        format!("export interface {}Events {{", covered.identifier),
    ];
    text.extend(lines(&merged).map(str::to_owned));
    text.push("}".to_owned());
    Ok(text)
}

fn member_key(member: &ModelMember) -> &str {
    let is_constructor = member.name == CONSTRUCTOR;
    if is_constructor {
        return "new";
    }
    &member.name
}

/// The object that makes a class's static calls; nothing for a class that has none and no topic.
fn render_statics<'a, 'm>(
    covered: &'a CoveredClass<'m>,
    shared: &Shared<'a, 'm>,
    topic: Option<&TopicSpec<'_>>,
    imports: &mut Imports<'a, 'm>,
) -> Result<Option<Vec<String>>> {
    let identifier = covered.identifier.as_str();
    let is_instantiable = covered.found.kind == TypeKind::Class;
    let statics: Vec<&ModelMember> = callable_members(covered.found)
        .into_iter()
        .filter(|member| member.is_static || (member.name == CONSTRUCTOR && is_instantiable))
        .collect();
    let mut renderer = Renderer::new(shared.classes);
    let mut names = Interner::default();
    let methods = statics
        .iter()
        .map(|member| render_method(member, &mut renderer, &mut names, identifier))
        .collect::<Result<IndexSet<String>>>()?;
    imports.add(&renderer.references);
    let is_types_only = methods.is_empty() && topic.is_none();
    if is_types_only {
        return Ok(None);
    }
    let mut table: IndexMap<&str, Vec<String>> = IndexMap::new();
    if shared.is_overload_pinned {
        for member in &statics {
            let descriptors = table.entry(member_key(member)).or_default();
            descriptors.push(quoted(&member.jvm_descriptor));
        }
    }
    let descriptors: Vec<String> = table
        .iter()
        .map(|(name, list)| format!("{}: [{}]", quoted(name), list.join(", ")))
        .collect();
    let topic_property = match topic {
        Some(topic) => format!(", topic: {}", serde_json::to_string(topic)?),
        None => String::new(),
    };
    let mut code = vec![String::new(), format!("interface {identifier}Statics {{")];
    if topic.is_some() {
        code.push(format!("  readonly TOPIC: Topic<{identifier}Events>;"));
    }
    code.extend(methods);
    code.push("}".to_owned());
    code.push(String::new());
    code.push(format!(
        "export const {identifier} = /* @__PURE__ */ javaClass<{identifier}Statics>({{ className: {}, descriptors: {{{}}}{topic_property} }});",
        quoted(&covered.found.name),
        descriptors.join(", ")
    ));
    Ok(Some(code))
}

pub(crate) fn render_class_file<'a, 'm>(
    covered: &'a CoveredClass<'m>,
    shared: &Shared<'a, 'm>,
    topic: Option<&TopicSpec<'_>>,
) -> Result<ClassFile> {
    let identifier = covered.identifier.as_str();
    let mut imports = Imports {
        own_identifier: identifier,
        by_identifier: IndexMap::new(),
    };
    let supers = super_closure(covered, shared.classes.own);
    let instance = render_instance(covered, &supers, shared, &mut imports);
    let events = match topic {
        Some(_) => Some(render_events(covered, &supers, shared, &mut imports)?),
        None => None,
    };
    let statics = render_statics(covered, shared, topic, &mut imports)?;
    let has_value = statics.is_some();

    let topic_type = if topic.is_some() { ", Topic" } else { "" };
    let mut text = vec![
        format!(
            "// Generated by `bun run gen:bridge` from the metadata model of {}. Do not edit.",
            shared.build
        ),
        String::new(),
        format!(
            "import type {{ JavaObject{topic_type} }} from \"{}\";",
            shared.style.types_module()
        ),
    ];
    if has_value {
        text.push(format!(
            "import {{ javaClass }} from \"{}\";",
            shared.style.java_class_module()
        ));
    }
    text.extend(imports.render(&covered.path, shared.style));
    text.push(String::new());
    text.push(format!("/** `{}` */", covered.found.name));
    text.push(format!(
        "export interface {identifier} extends {} {{",
        instance.extends.join(", ")
    ));
    text.extend(instance.body);
    text.push("}".to_owned());
    text.extend(events.into_iter().flatten());
    text.extend(statics.into_iter().flatten());
    text.push(String::new());
    Ok(ClassFile {
        text: text.join("\n"),
        has_value,
    })
}
