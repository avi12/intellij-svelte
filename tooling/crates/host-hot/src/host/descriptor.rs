//! What of plugin.xml the platform reads once.

use std::collections::BTreeSet;

const PLUGIN_ID: (&str, &str) = ("<id>", "</id>");
const IDEA_VERSION: (&str, &str) = ("<idea-version", "/>");
const DEPENDS: (&str, &str) = ("<depends", "</depends>");
/// The content modules it depends on, whose classes reach a running plugin only as `<depends>` do.
const MODULE_DEPENDENCIES: (&str, &str) = ("<dependencies>", "</dependencies>");
/// What the IDE shows of the plugin and reads once, none of which stops anything else applying. The
/// name and version are not here: the host shows an edit of either live.
const IDENTITY: [(&str, (&str, &str)); 2] = [
    ("vendor", ("<vendor", "</vendor>")),
    ("description", ("<description>", "</description>")),
];
const EXTENSIONS: (&str, &str) = ("<extensions defaultExtensionNs=\"", "</extensions>");
/// `element()` writes a plugin's descriptor with its extensions one level inside `<extensions>`.
const EXTENSION_LINE: &str = "    <";

/// Every part of `text` from an opening to its closing, both included.
fn spans<'a>(text: &'a str, (open, close): (&str, &str)) -> Vec<&'a str> {
    let mut found = Vec::new();
    let mut rest = text;
    while let Some(start) = rest.find(open) {
        let Some((_, from)) = rest.split_at_checked(start) else {
            break;
        };
        let Some(end) = from.find(close) else {
            break;
        };
        let Some((span, after)) = from.split_at_checked(end + close.len()) else {
            break;
        };
        found.push(span);
        rest = after;
    }
    found
}

fn facts<'a>(descriptor: &'a str, tags: (&str, &str)) -> Vec<&'a str> {
    let mut found = spans(descriptor, tags);
    found.sort_unstable();
    found
}

fn extension_names(descriptor: &str) -> BTreeSet<String> {
    let mut names = BTreeSet::new();
    for block in spans(descriptor, EXTENSIONS) {
        let Some(namespace) = block
            .strip_prefix(EXTENSIONS.0)
            .and_then(|rest| rest.split('"').next())
        else {
            continue;
        };
        let elements = block
            .lines()
            .filter_map(|line| line.strip_prefix(EXTENSION_LINE));
        for element in elements {
            let is_name = |found: char| found.is_alphanumeric() || matches!(found, '_' | '.' | '-');
            let name: String = element
                .chars()
                .take_while(|&found| is_name(found))
                .collect();
            if !name.is_empty() {
                names.insert(format!("{namespace}.{name}"));
            }
        }
    }
    names
}

/// Which parts of the plugin's identity differ: the IDE keeps what it read at start.
pub(super) fn changed_identity(before: &str, after: &str) -> Vec<&'static str> {
    IDENTITY
        .iter()
        .filter(|(_, tags)| facts(before, *tags) != facts(after, *tags))
        .map(|&(subject, _)| subject)
        .collect()
}

/// A descriptor but for its dependencies and the space they leave.
pub(super) fn without_dependencies(descriptor: &str) -> String {
    let mut kept = descriptor.to_owned();
    let dependencies = [DEPENDS, MODULE_DEPENDENCIES]
        .into_iter()
        .flat_map(|tags| spans(descriptor, tags));
    for dependency in dependencies {
        kept = kept.replacen(dependency, "", 1);
    }
    kept.split_whitespace().collect()
}

/// Why a change to the descriptor cannot be applied to the running IDE: the platform reads a
/// plugin's identity, dependencies and extension points once, and only an extension of a dynamic
/// point can come or go while it runs. `is_dependency_linked` says that the jar already depends on
/// every plugin a dependency could name.
pub(super) fn restart_reason(
    before: &str,
    after: &str,
    is_non_dynamic: &dyn Fn(&str) -> bool,
    is_dependency_linked: bool,
) -> Option<String> {
    let root_facts = [
        ("its id", PLUGIN_ID),
        ("the IDE versions it supports", IDEA_VERSION),
        ("the plugins it depends on", DEPENDS),
        ("the modules it depends on", MODULE_DEPENDENCIES),
    ];
    for (subject, tags) in root_facts {
        let is_skipped = is_dependency_linked && (tags == DEPENDS || tags == MODULE_DEPENDENCIES);
        let is_changed = !is_skipped && facts(before, tags) != facts(after, tags);
        if is_changed {
            return Some(format!(
                "{subject} changed in plugin.xml, and the IDE reads that only at start"
            ));
        }
    }
    let earlier = extension_names(before);
    let later = extension_names(after);
    let changed: Vec<&str> = earlier
        .symmetric_difference(&later)
        .map(String::as_str)
        .filter(|name| is_non_dynamic(name))
        .collect();
    if changed.is_empty() {
        return None;
    }
    Some(format!(
        "plugin.xml adds or removes {}, which the IDE does not allow while it runs",
        changed.join(", ")
    ))
}
