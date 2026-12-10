//! A model counted the way the research census did: extension points by what an extension must be,
//! split between the platform and the bundled plugins.

use std::collections::HashSet;

use crate::metadata::model::{ApiStatus, Area, ExtensionPoint, Model, PointKind, PLATFORM_PLUGIN};

const COLUMN_WIDTH: usize = 10;
const LABEL_WIDTH: usize = 34;

type Matches = fn(&ExtensionPoint) -> bool;

const ROWS: [(&str, Matches); 11] = [
    ("declared", |_| true),
    ("pure bean (XML only)", ExtensionPoint::is_pure_bean),
    ("bean carrying a class", |point| {
        point.kind == PointKind::Bean && !point.is_pure_bean()
    }),
    ("base type is an interface", |point| {
        point.kind == PointKind::Interface
    }),
    ("base type is an abstract class", |point| {
        point.kind == PointKind::AbstractClass
    }),
    ("base type is a concrete class", |point| {
        point.kind == PointKind::Class
    }),
    ("base type not in the IDE", |point| {
        point.kind == PointKind::Unknown
    }),
    ("dynamic", |point| point.is_dynamic),
    ("not dynamic (needs a restart)", |point| !point.is_dynamic),
    ("project or module level", |point| {
        point.area != Area::Application
    }),
    ("base type or bean is internal", |point| {
        point.api_status.contains(&ApiStatus::Internal)
    }),
];

fn row(label: &str, [platform, plugins, total]: [&str; 3]) -> String {
    format!("{label:<LABEL_WIDTH$}{platform:>COLUMN_WIDTH$}{plugins:>COLUMN_WIDTH$}{total:>COLUMN_WIDTH$}")
}

/// The census of a model as the CLI prints it.
pub fn render_census(model: &Model) -> String {
    let (platform, plugins): (Vec<&ExtensionPoint>, Vec<&ExtensionPoint>) = model
        .extension_points
        .iter()
        .partition(|point| point.declaring_plugin == PLATFORM_PLUGIN);
    let mut lines = vec![
        model.build.clone(),
        row("extension points", ["platform", "plugins", "total"]),
    ];
    lines.extend(ROWS.iter().map(|(label, matches)| {
        let count_of =
            |points: &[&ExtensionPoint]| points.iter().filter(|point| matches(point)).count();
        let (own, other) = (count_of(&platform), count_of(&plugins));
        let [own, other, total] = [own, other, own + other].map(|count| count.to_string());
        row(&format!("  {label}"), [&own, &other, &total])
    }));
    let declaring: HashSet<&str> = plugins
        .iter()
        .map(|point| point.declaring_plugin.as_str())
        .collect();
    let registrations: u64 = model.extension_points.iter().map(|point| point.uses).sum();
    let topics = &model.listener_topics;
    let registered = topics.iter().filter(|topic| topic.uses > 0).count();
    let listeners: u64 = topics.iter().map(|topic| topic.uses).sum();
    let members: usize = model.types.iter().map(|found| found.members.len()).sum();
    lines.push(format!(
        "{registrations} extensions registered by the IDE itself, from {} plugins beside the platform",
        declaring.len()
    ));
    lines.push(format!(
        "{} listener topics, {registered} of them with listeners in descriptors ({listeners} registrations)",
        topics.len()
    ));
    lines.push(format!(
        "{} types with {members} members, {} step(s) out from the base types",
        model.types.len(),
        model.depth
    ));
    lines.join("\n")
}

#[cfg(test)]
mod tests {
    use crate::metadata::census::render_census;
    use crate::metadata::model::Model;

    #[test]
    fn the_census_counts_points_by_what_an_extension_must_be_platform_and_plugins_apart() {
        let model: Model =
            serde_json::from_str(include_str!("../../fixtures/manifest-model.json")).unwrap();
        let census = render_census(&model);
        let counts = |label: &str| -> Vec<&str> {
            let line = census
                .lines()
                .find_map(|line| line.trim_start().strip_prefix(label))
                .unwrap();
            line.split_whitespace().collect()
        };

        assert_eq!(census.lines().next(), Some("XX-1.2.3"));
        assert_eq!(counts("declared"), ["4", "1", "5"]);
        assert_eq!(counts("pure bean (XML only)"), ["2", "1", "3"]);
        assert_eq!(counts("bean carrying a class"), ["1", "0", "1"]);
        assert_eq!(counts("base type is an interface").first(), Some(&"1"));
        assert!(census.contains("11 extensions registered"));
    }
}
