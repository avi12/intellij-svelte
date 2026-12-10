//! A development run splits the descriptor in two: what the IDE must read from the jar as it starts
//! (the plugin's identity, its themes, extensions of points that are not dynamic, the dev opener),
//! and what the host registers itself, each with its own disposable, so that adding, removing or
//! changing it applies to the running IDE without a reload.

use serde::Serialize;

use crate::descriptor::contribution::{
    contribution_of, own_points, point_name, Context, Contribution, ContributionKind, Facts, Item,
    COLOR_SCHEME_POINT,
};
use crate::descriptor::jar::HostContract;
use crate::descriptor::spans::{children_of, lines_of, root_of, Span};

fn container_kind(name: &str) -> Option<ContributionKind> {
    match name {
        "extensionPoints" => Some(ContributionKind::ExtensionPoint),
        "extensions" => Some(ContributionKind::Extension),
        "actions" => Some(ContributionKind::Action),
        "applicationListeners" => Some(ContributionKind::ApplicationListener),
        "projectListeners" => Some(ContributionKind::ProjectListener),
        _ => None,
    }
}

/// The points are registered before any extension, wherever the descriptor declares them, and a
/// colour scheme before the theme that names it: the IDE switches to a theme as it appears, and
/// looks its scheme up at once.
fn registration_rank(contribution: &Contribution) -> u8 {
    let is_extension_point = contribution.kind == ContributionKind::ExtensionPoint;
    if is_extension_point {
        return 0;
    }
    let is_color_scheme = contribution.point.as_deref() == Some(COLOR_SCHEME_POINT);
    if is_color_scheme {
        return 1;
    }
    2
}

/// A descriptor split for a development run.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Split {
    /// The descriptor the jar keeps.
    pub(super) plugin_xml: String,
    /// Every contribution the host knows of, static ones included.
    pub(super) contributions: Vec<Contribution>,
}

impl Split {
    /// Marks the descriptor as an optional dependency's (`config-file`): its contributions are
    /// skipped when that plugin is not there.
    pub(super) fn mark_optional(&mut self) {
        for contribution in &mut self.contributions {
            contribution.is_optional = Some(true);
        }
    }
}

/// The elements inside one element.
fn inside<'text>(plugin_xml: &'text str, span: &Span<'_>) -> Vec<Span<'text>> {
    children_of(plugin_xml, span.body_start, span.body_end)
}

/// Splits a plugin's descriptor: the descriptor the jar keeps, and every contribution the host
/// registers itself so that an edit of it applies live.
pub(super) fn split_for_development(
    plugin_xml: &str,
    facts: &Facts,
    contract: &HostContract,
) -> Split {
    let Some(root) = root_of(plugin_xml) else {
        return Split {
            plugin_xml: plugin_xml.to_owned(),
            contributions: Vec::new(),
        };
    };

    let context = Context {
        facts,
        own: own_points(plugin_xml),
        contract,
    };
    let mut contributions = Vec::new();
    let mut kept = String::new();
    for section in inside(plugin_xml, &root) {
        let Some(kind) = container_kind(section.name) else {
            kept.push_str(lines_of(plugin_xml, section.start, section.end));
            continue;
        };

        let namespace = section.attributes.get("defaultExtensionNs").copied();
        let mut static_lines = String::new();
        for span in inside(plugin_xml, &section) {
            let item = Item {
                kind,
                namespace,
                span: &span,
                xml: span.xml(plugin_xml),
            };
            let contribution = contribution_of(&item, &context);
            if contribution.is_static {
                static_lines.push_str(lines_of(plugin_xml, span.start, span.end));
            }
            contributions.push(contribution);
        }

        if !static_lines.is_empty() {
            kept.push_str(lines_of(plugin_xml, section.start, section.body_start));
            kept.push_str(&static_lines);
            kept.push_str(lines_of(plugin_xml, section.body_end, section.end));
        }
    }

    contributions.sort_by_key(registration_rank);

    let head = plugin_xml.get(..root.body_start).unwrap_or_default();
    let tail = plugin_xml.get(root.body_end..).unwrap_or_default();
    Split {
        plugin_xml: format!("{head}\n{kept}{}", tail.trim_start()),
        contributions,
    }
}

/// The names a split looks up in the IDE's model.
#[derive(Debug, Default, Serialize)]
pub(super) struct Names {
    points: Vec<String>,
    topics: Vec<String>,
}

/// The points and listener interfaces a descriptor names.
pub(super) fn names_of(plugin_xml: &str) -> Names {
    let mut names = Names::default();
    let Some(root) = root_of(plugin_xml) else {
        return names;
    };
    for section in inside(plugin_xml, &root) {
        let Some(kind) = container_kind(section.name) else {
            continue;
        };
        let namespace = section.attributes.get("defaultExtensionNs").copied();
        for span in inside(plugin_xml, &section) {
            match kind {
                ContributionKind::Extension => {
                    names.points.push(point_name(namespace, span.name));
                }
                ContributionKind::ApplicationListener | ContributionKind::ProjectListener => {
                    let topic = span.attributes.get("topic").copied().unwrap_or_default();
                    names.topics.push(topic.to_owned());
                }
                ContributionKind::Action | ContributionKind::ExtensionPoint => {}
            }
        }
    }
    names
}
