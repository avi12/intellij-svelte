use crate::jvm::classes::fields;
use crate::jvm::classes::fixture::{class_file, Source, CONSTANT};
use crate::jvm::classes::hold::rename::{kept_by, restarted};
use crate::jvm::classes::hold::*;
use crate::jvm::classes::parse::{Class, Member, ACC_FINAL, ACC_PRIVATE, ACC_STATIC};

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

const INLINED: u16 = ACC_STATIC | ACC_FINAL | CONSTANT;

/// Splits an edit of `p/A`'s body and fields, with and without the field rewrite.
fn split_fields(
    before: &'static [(&'static str, u16)],
    after: &'static [(&'static str, u16)],
) -> impl Iterator<Item = (Entries, Split)> {
    [false, true].into_iter().map(move |is_hot_fields| {
        let with = |fields, body| {
            jar(&[Source {
                fields,
                ..class("p/A", &["a"], &[], body)
            }])
        };
        let mut running = with(before, 1);
        if is_hot_fields {
            running = fields::rewrite(&running, &Entries::new()).entries;
        }
        let found = split(&running, &with(after, 2), is_hot_fields);
        (running, found)
    })
}

fn declared_fields(entries: &Entries) -> Vec<String> {
    let class = parse(entries.get("p/A.class").unwrap()).unwrap();
    class
        .shape
        .members
        .into_keys()
        .filter(|member| !member.descriptor.starts_with('('))
        .map(|member| member.name)
        .collect()
}

#[test]
fn a_removed_constant_stays_in_the_swapped_class() {
    let before = &[("cache", ACC_STATIC), ("GONE", INLINED)];
    for (running, found) in split_fields(before, &[("cache", ACC_STATIC)]) {
        assert!(found.held.is_empty(), "{:?}", found.held);
        assert_eq!(found.swapped, 1);
        assert_eq!(declared_fields(&found.merged), declared_fields(&running));
    }
}

#[test]
fn an_added_constant_is_left_out_of_the_swapped_class() {
    let after = &[("cache", ACC_STATIC), ("ADDED", INLINED)];
    for (running, found) in split_fields(&[("cache", ACC_STATIC)], after) {
        assert!(found.held.is_empty(), "{:?}", found.held);
        assert_eq!(found.swapped, 1);
        assert_eq!(declared_fields(&found.merged), declared_fields(&running));
    }
}

#[test]
fn a_removed_static_field_comes_under_a_new_name_and_its_static_state_starts_over() {
    let before = &[("cache", ACC_STATIC), ("gone", ACC_STATIC)];
    for (_, found) in split_fields(before, &[("cache", ACC_STATIC)]) {
        assert!(found.held.is_empty(), "{:?}", found.held);
        let said = "A comes under a new name, so its static fields cache, gone start over";
        assert!(
            found.notes.iter().any(|note| note.contains(said)),
            "{:?}",
            found.notes
        );
    }
}

#[test]
fn reordered_fields_are_swapped_in_the_running_order() {
    let before = &[
        ("LIMIT", INLINED),
        ("first", ACC_STATIC),
        ("second", ACC_STATIC),
    ];
    let after = &[
        ("second", ACC_STATIC),
        ("first", ACC_STATIC),
        ("LIMIT", INLINED),
    ];
    for (running, found) in split_fields(before, after) {
        assert!(found.held.is_empty(), "{:?}", found.held);
        let merged = found.merged.get("p/A.class").unwrap();
        let expected = fields::field_names(running.get("p/A.class").unwrap());
        assert_eq!(fields::field_names(merged), expected);
    }
}

/// `p/A`, which makes the lambda `made`, and that lambda holding `fields`.
fn lambda(made: &'static [(&str, &str)], fields: &'static [(&'static str, u16)]) -> Entries {
    jar(&[
        class("p/A", &["a"], made, 1),
        Source {
            fields,
            ..class("p/A$1", &["run"], &[], 1)
        },
    ])
}

#[test]
fn a_lambda_that_captures_more_comes_as_a_new_class_with_its_creator() {
    let calls = &[("p/A$1", "run")];
    let running = lambda(calls, &[("$file", ACC_FINAL)]);
    let built = lambda(calls, &[("$file", ACC_FINAL), ("$scroll", ACC_FINAL)]);
    for is_hot_fields in [false, true] {
        let found = split(&running, &built, is_hot_fields);
        assert!(found.held.is_empty(), "{:?}", found.held);
        // What is suspended keeps its class
        assert_eq!(found.merged.get("p/A$1.class"), running.get("p/A$1.class"));
        assert!(found.merged.contains_key("p/A$2.class"));
        let creator = parse(found.merged.get("p/A.class").unwrap()).unwrap();
        assert!(creator.types.contains("p/A$2"), "{:?}", creator.types);
    }
}

fn with_member(name: &str, descriptor: &str, access: u16) -> Class {
    let mut class = Class::default();
    let member = Member {
        name: name.to_owned(),
        descriptor: descriptor.to_owned(),
    };
    class.shape.members.insert(member, access);
    class
}

#[test]
fn static_state_holds_nothing_and_only_what_is_no_singleton_starts_over() {
    let own = ACC_STATIC | ACC_FINAL;
    let mut running = BTreeMap::from([
        (
            "p/I$$v1",
            with_member("Companion", "Lp/I$$v1$Companion;", own),
        ),
        ("p/I$$v1$Companion", with_member("count", "I", ACC_PRIVATE)),
    ]);
    assert_eq!(kept_by("p/I$$v1", &running, &BTreeSet::new()), None);
    running.insert("p/I$$v1", with_member("shared", "Lp/Other;", own));
    assert_eq!(kept_by("p/I$$v1", &running, &BTreeSet::new()), None);
    assert_eq!(restarted("p/I$$v1", &running["p/I$$v1"]), ["shared"]);
}

#[test]
fn a_lazy_delegate_and_the_array_of_delegated_properties_hold_nothing_a_new_class_cannot_derive() {
    let own = ACC_STATIC | ACC_FINAL | ACC_PRIVATE;
    let lazy = "Lkotlin/Lazy;";
    let array = "[Lkotlin/reflect/KProperty;";
    for (name, descriptor, access) in [
        ("all$delegate", lazy, own),
        ("cache$delegate", lazy, ACC_PRIVATE | ACC_FINAL),
        (
            "rules$delegate",
            "Lcom/avi12/intellijsvelte/p_next_1f83d942/ide/DerivedSetting;",
            own,
        ),
        ("$$delegatedProperties", array, own),
        ("$$delegatedProperties0123456789abcdef", array, own),
    ] {
        let running = BTreeMap::from([("p/A", with_member(name, descriptor, access))]);
        assert_eq!(kept_by("p/A", &running, &BTreeSet::new()), None, "{name}");
    }
}

#[test]
fn a_static_delegate_that_keeps_a_value_of_its_own_starts_over() {
    let own = ACC_STATIC | ACC_FINAL | ACC_PRIVATE;
    let running = BTreeMap::from([(
        "p/A",
        with_member(
            "level$delegate",
            "Lkotlin/properties/ReadWriteProperty;",
            own,
        ),
    )]);
    assert_eq!(kept_by("p/A", &running, &BTreeSet::new()), None);
    assert_eq!(restarted("p/A", &running["p/A"]), ["level$delegate"]);
}

#[test]
fn a_rebuild_that_only_moved_line_numbers_swaps_nothing() {
    use crate::jvm::classes::fixture::*;
    let running: Entries = [("p/A.class".to_owned(), lined_class(RETURNS, LINES_AT_TOP))].into();
    let moved: Entries = [(
        "p/A.class".to_owned(),
        lined_class(RETURNS, LINES_MOVED_DOWN),
    )]
    .into();
    let found = split(&running, &moved, true);
    assert_eq!(found.swapped, 0);
    assert!(found.held.is_empty());
    assert_eq!(found.merged, running);
    let edited: Entries = [(
        "p/A.class".to_owned(),
        lined_class(IDLES_THEN_RETURNS, LINES_AT_TOP),
    )]
    .into();
    assert_eq!(split(&running, &edited, true).swapped, 1);
}
