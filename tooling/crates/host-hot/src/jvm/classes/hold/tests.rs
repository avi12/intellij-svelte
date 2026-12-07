use crate::jvm::classes::fixture::{class_file, Source};
use crate::jvm::classes::hold::*;
use crate::jvm::classes::parse::ACC_PRIVATE;

fn class(
    name: &'static str,
    methods: &'static [&'static str],
    calls: &'static [(&'static str, &'static str)],
    body: u32,
) -> Source {
    Source {
        name,
        methods,
        calls,
        body,
        fields: &[],
    }
}

/// `p/A` with an instance field, which only the object holding it can fill.
fn stateful(methods: &'static [&'static str], body: u32) -> Source {
    Source {
        fields: &[("cache", ACC_PRIVATE)],
        ..class("p/A", methods, &[], body)
    }
}

fn jar(sources: &[Source]) -> Entries {
    sources
        .iter()
        .map(|source| (format!("{}.class", source.name), class_file(source)))
        .collect()
}

#[test]
fn a_reshaped_class_waits_while_an_unrelated_body_change_is_swapped() {
    let running = jar(&[stateful(&["a"], 1), class("p/B", &["b"], &[], 1)]);
    let built = jar(&[stateful(&["a", "more"], 1), class("p/B", &["b"], &[], 2)]);
    let found = split(&running, &built, false);
    let reason = "adds method more, and a new class would lose what its field cache holds";
    let held = BTreeMap::from([("p.A".to_owned(), reason.to_owned())]);
    assert_eq!(found.held, held);
    assert_eq!(found.swapped, 1);
    assert_eq!(found.merged.get("p/A.class"), running.get("p/A.class"));
    assert_eq!(found.merged.get("p/B.class"), built.get("p/B.class"));
}

#[test]
fn what_needs_something_the_running_jvm_lacks_waits_too_and_so_does_its_caller() {
    let running = jar(&[
        stateful(&["a"], 1),
        class("p/B", &["b"], &[], 1),
        class("p/C", &["c"], &[("p/A", "a")], 1),
    ]);
    let built = jar(&[
        stateful(&["a", "more"], 1),
        class("p/B", &["b"], &[("p/A", "more")], 2),
        class("p/C", &["c"], &[("p/A", "a")], 2),
        class("p/D", &["d"], &[("p/E", "e")], 1),
        class("p/E", &["e"], &[("p/A", "more")], 1),
    ]);
    let found = split(&running, &built, false);
    let held: Vec<&str> = found.held.keys().map(String::as_str).collect();
    assert_eq!(held, ["p.A", "p.B", "p.D", "p.E"]);
    assert_eq!(
        found.held["p.B"],
        "calls A.more, which the running IDE lacks"
    );
    assert_eq!(found.held["p.D"], "uses E, which the running IDE lacks");
    assert_eq!(found.swapped, 1);
    assert!(!found.merged.contains_key("p/E.class"));
}

#[test]
fn new_and_removed_classes_keep_the_running_jvm_linkable() {
    let running = jar(&[class("p/Old", &["o"], &[], 1)]);
    let built = jar(&[class("p/New", &["n"], &[], 1)]);
    let found = split(&running, &built, false);
    assert!(found.held.is_empty());
    assert_eq!(found.swapped, 1);
    assert_eq!(found.merged.len(), 2);
}

#[test]
fn a_reshaped_class_with_no_state_comes_under_a_new_name() {
    let running = jar(&[
        class("p/A", &["a"], &[], 1),
        class("p/B", &["b"], &[("p/A", "a")], 1),
    ]);
    let built = jar(&[
        class("p/A", &["a", "more"], &[], 1),
        class("p/B", &["b"], &[("p/A", "more")], 1),
    ]);
    let found = split(&running, &built, false);
    assert!(found.held.is_empty());
    let renewed = BTreeMap::from([("p.A".to_owned(), "p.A$$v1".to_owned())]);
    assert_eq!(found.renewed, renewed);
    assert_eq!(found.merged.get("p/A.class"), running.get("p/A.class"));
    assert!(found.merged.contains_key("p/A$$v1.class"));
    // The next edit of it names the class after the one the JVM now has
    let again = jar(&[
        class("p/A", &["a", "more", "last"], &[], 1),
        class("p/B", &["b"], &[("p/A", "more")], 1),
    ]);
    let next = split(&found.merged, &again, false);
    assert_eq!(next.renewed["p.A"], "p.A$$v2");
}

#[test]
fn a_class_gaining_its_first_field_comes_under_a_new_name() {
    let running = jar(&[class("p/A", &["a"], &[], 1)]);
    let built = jar(&[stateful(&["a"], 1)]);
    let found = split(&running, &built, false);
    assert!(found.held.is_empty());
    assert_eq!(found.renewed["p.A"], "p.A$$v1");
}

fn with_contribution(mut entries: Entries, xml: &str) -> Entries {
    let json = serde_json::json!({ "contributions": [{ "xml": xml }] });
    entries.insert(
        "intellij-svelte-dev.json".to_owned(),
        json.to_string().into_bytes(),
    );
    entries
}

#[test]
fn a_class_with_state_that_a_contribution_names_comes_under_a_new_name() {
    let xml = "<applicationService serviceImplementation=\"p.A\"/>";
    let running = with_contribution(jar(&[stateful(&["a"], 1)]), xml);
    let built = with_contribution(jar(&[stateful(&["a", "more"], 1)]), xml);
    let found = split(&running, &built, false);
    assert!(found.held.is_empty());
    assert_eq!(found.renewed["p.A"], "p.A$$v1");
    assert!(found.merged.contains_key("p/A$$v1.class"));
}

#[test]
fn a_class_with_state_that_no_contribution_names_still_waits() {
    let xml = "<applicationService serviceImplementation=\"p.Other\"/>";
    let running = with_contribution(jar(&[stateful(&["a"], 1)]), xml);
    let built = with_contribution(jar(&[stateful(&["a", "more"], 1)]), xml);
    assert!(split(&running, &built, false).held.contains_key("p.A"));
}
