//! What the host of a development run registers itself: one element of the descriptor each, with
//! what registering it needs.

use std::sync::LazyLock;

use indexmap::IndexMap;
use regex::Regex;
use serde::{Deserialize, Serialize};

use crate::descriptor::jar::HostContract;
use crate::descriptor::resources::resources_named;
use crate::descriptor::spans::{attributes_of, group, matches, Pattern, Span};

/// What a contribution the host registers itself is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) enum ContributionKind {
    Extension,
    /// An `<action>` or a `<group>` of `<actions>`.
    Action,
    ApplicationListener,
    ProjectListener,
    /// An `<extensionPoint>` the plugin declares itself.
    ExtensionPoint,
}

/// One element of the descriptor, as the host of a development run reads it. The fields are written
/// in this order.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Contribution {
    /// The resource files the element names, which the host reads from disk as it registers it.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) resources: Option<Vec<String>>,
    /// Changes with the content of those files, so an edit of one registers the contribution again.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) resource_stamp: Option<String>,
    pub(super) kind: ContributionKind,
    /// The element's text, exactly as the descriptor has it.
    pub(super) xml: String,
    /// Registered by the IDE from the jar as it starts; the host registers it only when it changes
    /// later.
    pub(super) is_static: bool,
    /// For an extension: the qualified point, where it lives, and the bean it is read into (none for
    /// an interface).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) point: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) area: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) bean_class: Option<String>,
    /// For an extension of one of the plugin's own points: that point, so an edit of it registers
    /// the extension again.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) point_stamp: Option<String>,
    /// Whether the IDE lets the point change while it runs; one that does not may be read only at
    /// start.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) is_dynamic: Option<bool>,
    /// For a listener: the class and field of the `Topic` it subscribes to.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) topic_class: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) topic_field: Option<String>,
    /// From the descriptor of an optional dependency: skipped, not an error, when that plugin is
    /// not there.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) is_optional: Option<bool>,
    /// Set for an element of `java/plugin.xml`: the host loads its classes from the plugin's own
    /// Java code, and registers it again when that changes.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) user_stamp: Option<String>,
}

impl Contribution {
    fn new(kind: ContributionKind, xml: &str, is_static: bool) -> Self {
        Self {
            resources: None,
            resource_stamp: None,
            kind,
            xml: xml.to_owned(),
            is_static,
            point: None,
            area: None,
            bean_class: None,
            point_stamp: None,
            is_dynamic: None,
            topic_class: None,
            topic_field: None,
            is_optional: None,
            user_stamp: None,
        }
    }
}

/// What the IDE says about one extension point.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Point {
    pub(super) name: String,
    area: String,
    is_dynamic: bool,
    pub(super) declaring_plugin: String,
    #[serde(default)]
    bean_class: Option<String>,
}

/// The topic of a listener interface.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Topic {
    #[serde(default)]
    topic_class: Option<String>,
    #[serde(default)]
    topic_field: Option<String>,
}

/// What the IDE says about the points and topics a descriptor names, and the plugin's resources.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct Facts {
    /// The points, by the name a descriptor asks for.
    pub(super) points: IndexMap<String, Point>,
    /// The topics, by the listener interface.
    pub(super) topics: IndexMap<String, Topic>,
    /// The plugin's resource files, each with a digest of its content.
    #[serde(default)]
    pub(super) resources: IndexMap<String, String>,
    /// The plugin's own message bundle (`messages.Toy`), which an element that gives a key and
    /// names no bundle reads.
    #[serde(default)]
    pub(super) plugin_bundle: Option<String>,
}

/// The point of a colour scheme.
pub(super) const COLOR_SCHEME_POINT: &str = "com.intellij.bundledColorScheme";
/// Points the IDE reads before the first window opens: a theme must be known when the look and feel
/// is restored.
const STARTUP_POINTS: [&str; 2] = ["com.intellij.themeProvider", COLOR_SCHEME_POINT];

/// The `area` of a point that lives in each project, as a descriptor writes it.
const DESCRIPTOR_PROJECT_AREA: &str = "IDEA_PROJECT";
/// The same, as the host reads it.
const HOST_PROJECT_AREA: &str = "project";

static PLUGIN_ID: Pattern = LazyLock::new(|| Regex::new("<id>([^<]*)</id>").ok());
static OWN_POINT: Pattern =
    LazyLock::new(|| Regex::new(r#"<extensionPoint(?-u:\b)(?:[^>"]|"[^"]*")*>"#).ok());

/// A point the plugin declares: its element, and what registering an extension of it needs.
#[derive(Debug)]
pub(super) struct OwnPoint<'text> {
    xml: &'text str,
    area: Option<&'static str>,
    bean_class: Option<&'text str>,
}

fn project_area(area: Option<&&str>) -> Option<&'static str> {
    (area == Some(&DESCRIPTOR_PROJECT_AREA)).then_some(HOST_PROJECT_AREA)
}

/// The points the descriptor declares itself, by qualified name: what the IDE's model cannot say
/// about them.
pub(super) fn own_points(plugin_xml: &str) -> IndexMap<String, OwnPoint<'_>> {
    let id = matches(&PLUGIN_ID, plugin_xml)
        .next()
        .map_or("", |found| group(&found, 1));
    matches(&OWN_POINT, plugin_xml)
        .map(|found| {
            let xml = group(&found, 0);
            let attributes = attributes_of(xml);
            let name = attributes.get("name").copied().unwrap_or_default();
            let own = OwnPoint {
                xml,
                area: project_area(attributes.get("area")),
                bean_class: attributes.get("beanClass").copied(),
            };
            (format!("{id}.{name}"), own)
        })
        .collect()
}

/// Whether `name` is `lower` or a word ending in `suffix`: `key` and `groupKey`.
fn is_attribute_of(name: &str, lower: &str, suffix: &str) -> bool {
    let is_word = |stem: &str| {
        !stem.is_empty()
            && stem
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_')
    };
    name == lower || name.strip_suffix(suffix).is_some_and(is_word)
}

/// Whether an element reads a message of the plugin's own bundle: it gives a key, and names no
/// bundle to read it from.
fn is_reading_plugin_bundle(item: &Span<'_>) -> bool {
    let has = |lower, suffix| {
        item.attributes
            .keys()
            .any(|name| is_attribute_of(name, lower, suffix))
    };
    has("key", "Key") && !has("bundle", "Bundle")
}

/// The extensions whose open UI the IDE closes when their registration goes. What they read from
/// the resources (an icon, the bundle's texts) the running host reads from disk again by itself.
const OPEN_SURFACES: [&str; 3] = [
    "applicationConfigurable",
    "projectConfigurable",
    "toolWindow",
];

/// Records what an extension's attributes name among the resources, and a stamp of their content.
/// A surface is never stamped: registering it anew would close it.
fn stamp_resources(contribution: &mut Contribution, item: &Span<'_>, facts: &Facts) {
    if OPEN_SURFACES.contains(&item.name) {
        return;
    }
    let bundle = facts
        .plugin_bundle
        .as_deref()
        .filter(|_| is_reading_plugin_bundle(item));
    let values: Vec<&str> = item.attributes.values().copied().chain(bundle).collect();
    let named = resources_named(&values, facts.resources.keys().map(String::as_str));
    if named.is_empty() {
        return;
    }
    let digests: Vec<&str> = named
        .iter()
        .filter_map(|resource| facts.resources.get(*resource))
        .map(String::as_str)
        .collect();
    contribution.resource_stamp = Some(digests.join(" "));
    contribution.resources = Some(named.into_iter().map(str::to_owned).collect());
}

/// One element of a container.
pub(super) struct Item<'a, 'text> {
    pub(super) kind: ContributionKind,
    pub(super) namespace: Option<&'text str>,
    pub(super) span: &'a Span<'text>,
    pub(super) xml: &'text str,
}

/// What a descriptor's elements are read against.
pub(super) struct Context<'a, 'text> {
    pub(super) facts: &'a Facts,
    pub(super) own: IndexMap<String, OwnPoint<'text>>,
    pub(super) contract: &'a HostContract,
}

/// The qualified name of the point an extension element registers with.
pub(super) fn point_name(namespace: Option<&str>, tag: &str) -> String {
    namespace.map_or_else(|| tag.to_owned(), |namespace| format!("{namespace}.{tag}"))
}

fn extension(item: &Item<'_, '_>, context: &Context<'_, '_>) -> Contribution {
    let name = point_name(item.namespace, item.span.name);
    let mut contribution = Contribution::new(item.kind, item.xml, false);
    if let Some(declared) = context.own.get(&name) {
        stamp_resources(&mut contribution, item.span, context.facts);
        contribution.area = declared.area.map(str::to_owned);
        contribution.bean_class = declared.bean_class.map(str::to_owned);
        contribution.point_stamp = Some(declared.xml.to_owned());
        contribution.point = Some(name);
        return contribution;
    }

    let point = context.facts.points.get(&name);
    contribution.is_static = point.is_none_or(|point| {
        !point.is_dynamic
            || STARTUP_POINTS.contains(&point.name.as_str())
            || item.xml.contains(&context.contract.surface_opener_class)
    });
    // A static one of a point that cannot change is the jar's for good. One that can (a theme) is
    // stamped like any other, so an edit of its file withdraws the jar's registration and registers
    // it again from disk
    let is_fixed = contribution.is_static && !point.is_some_and(|point| point.is_dynamic);
    if !is_fixed {
        stamp_resources(&mut contribution, item.span, context.facts);
    }
    contribution.area = point.map(|point| point.area.clone());
    contribution.bean_class = point.and_then(|point| point.bean_class.clone());
    contribution.is_dynamic = point.map(|point| point.is_dynamic);
    contribution.point = Some(name);
    contribution
}

fn listener(item: &Item<'_, '_>, facts: &Facts) -> Contribution {
    let interface = item
        .span
        .attributes
        .get("topic")
        .copied()
        .unwrap_or_default();
    let topic = facts.topics.get(interface);
    let topic_class = topic.and_then(|topic| topic.topic_class.clone());
    let topic_field = topic.and_then(|topic| topic.topic_field.clone());
    let is_static = topic_class.is_none() || topic_field.is_none();
    Contribution {
        topic_class,
        topic_field,
        ..Contribution::new(item.kind, item.xml, is_static)
    }
}

/// One element of a container, with what the host needs to register it; what it cannot register
/// stays static.
pub(super) fn contribution_of(item: &Item<'_, '_>, context: &Context<'_, '_>) -> Contribution {
    match item.kind {
        // The jar keeps it: another plugin that extends it looks it up as it loads, before the host
        // could register it. One added or changed while the IDE runs is still the host's to
        // register
        ContributionKind::ExtensionPoint => Contribution {
            area: project_area(item.span.attributes.get("area")).map(str::to_owned),
            ..Contribution::new(item.kind, item.xml, true)
        },
        ContributionKind::Extension => extension(item, context),
        ContributionKind::Action => Contribution::new(item.kind, item.xml, false),
        ContributionKind::ApplicationListener | ContributionKind::ProjectListener => {
            listener(item, context.facts)
        }
    }
}
