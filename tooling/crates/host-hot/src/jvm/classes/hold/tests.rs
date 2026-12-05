use crate::jvm::classes::fixture::{class_file, Source};
use crate::jvm::classes::hold::*;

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

fn jar(sources: &[Source]) -> Entries {
    sources
        .iter()
        .map(|source| (format!("{}.class", source.name), class_file(source)))
        .collect()
}

#[test]
fn a_reshaped_class_waits_while_an_unrelated_body_change_is_swapped() {
    let running = jar(&[class("p/A", &["a"], &[], 1), class("p/B", &["b"], &[], 1)]);
    let built = jar(&[
        class("p/A", &["a", "more"], &[], 1),
        class("p/B", &["b"], &[], 2),
    ]);
    let found = split(&running, &built, Redefinition::Standard);
    let held = BTreeMap::from([("p.A".to_owned(), "adds method more".to_owned())]);
    assert_eq!(found.held, held);
    assert_eq!(found.swapped, 1);
    assert_eq!(found.merged.get("p/A.class"), running.get("p/A.class"));
    assert_eq!(found.merged.get("p/B.class"), built.get("p/B.class"));
}

#[test]
fn what_needs_something_the_running_jvm_lacks_waits_too_and_so_does_its_caller() {
    let running = jar(&[
        class("p/A", &["a"], &[], 1),
        class("p/B", &["b"], &[], 1),
        class("p/C", &["c"], &[("p/A", "a")], 1),
    ]);
    let built = jar(&[
        class("p/A", &["a", "more"], &[], 1),
        class("p/B", &["b"], &[("p/A", "more")], 2),
        class("p/C", &["c"], &[("p/A", "a")], 2),
        class("p/D", &["d"], &[("p/E", "e")], 1),
        class("p/E", &["e"], &[("p/A", "more")], 1),
    ]);
    let found = split(&running, &built, Redefinition::Standard);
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
    let found = split(&running, &built, Redefinition::Standard);
    assert!(found.held.is_empty());
    assert_eq!(found.swapped, 1);
    assert_eq!(found.merged.len(), 2);
}

#[test]
fn enhanced_redefinition_takes_a_reshaped_class_and_names_it_as_renewed() {
    let running = jar(&[class("p/A", &["a"], &[], 1), class("p/B", &["b"], &[], 1)]);
    let built = jar(&[
        class("p/A", &["a", "more"], &[], 1),
        class("p/B", &["b"], &[], 2),
    ]);
    let found = split(&running, &built, Redefinition::Enhanced);
    assert!(found.held.is_empty());
    assert_eq!(found.swapped, 2);
    let renewed = BTreeMap::from([("p.A".to_owned(), "p.A".to_owned())]);
    assert_eq!(found.renewed, renewed);
}

#[test]
fn an_added_instance_field_is_reported_as_unset_and_a_static_one_is_not() {
    let running = jar(&[class("p/A", &["a"], &[], 1)]);
    let built = jar(&[Source {
        fields: &[("cache", ACC_PRIVATE), ("SHARED", ACC_STATIC)],
        ..class("p/A", &["a"], &[], 1)
    }]);
    let found = split(&running, &built, Redefinition::Enhanced);
    assert_eq!(found.unset, ["p.A.cache"]);
}
