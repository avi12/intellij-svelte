use crate::jvm::classes::anonymous::*;
use crate::jvm::classes::fixture::{class_file, Source};
use crate::jvm::classes::hold::split;
use crate::jvm::classes::parse::ACC_PRIVATE;

fn anonymous(
    name: &'static str,
    methods: &'static [&'static str],
    fields: &'static [(&'static str, u16)],
) -> Source {
    Source {
        name,
        methods,
        calls: &[],
        body: 1,
        fields,
    }
}

fn outer(calls: &'static [(&'static str, &'static str)]) -> Source {
    Source {
        calls,
        ..anonymous("p/Box", &["show"], &[])
    }
}

fn jar(sources: &[Source]) -> Entries {
    sources
        .iter()
        .map(|source| (format!("{}.class", source.name), class_file(source)))
        .collect()
}

const CONTEXT: &[(&str, u16)] = &[("$context", ACC_PRIVATE)];

#[test]
fn an_anonymous_class_added_before_another_does_not_take_its_name() {
    let running = jar(&[
        outer(&[("p/Box$1", "paint")]),
        anonymous("p/Box$1", &["paint"], &[]),
    ]);
    let built = jar(&[
        outer(&[("p/Box$1", "click"), ("p/Box$2", "paint")]),
        anonymous("p/Box$1", &["click"], CONTEXT),
        anonymous("p/Box$2", &["paint"], &[]),
    ]);
    let aligned = align(&running, &built);
    assert_eq!(aligned.get("p/Box$1.class"), running.get("p/Box$1.class"));
    assert!(aligned.contains_key("p/Box$2.class"));
    let found = split(&running, &built, false);
    assert!(found.held.is_empty(), "{:?}", found.held);
}

#[test]
fn removing_an_anonymous_class_keeps_the_names_of_the_others() {
    let running = jar(&[
        anonymous("p/Box$1", &["click"], CONTEXT),
        anonymous("p/Box$2", &["paint"], &[]),
    ]);
    let built = jar(&[anonymous("p/Box$1", &["paint"], &[])]);
    let aligned = align(&running, &built);
    assert_eq!(aligned.keys().collect::<Vec<_>>(), ["p/Box$2.class"]);
}

#[test]
fn a_class_nested_in_a_renumbered_one_follows_it() {
    let running = jar(&[
        anonymous("p/Box$1", &["paint"], &[]),
        anonymous("p/Box$1$1", &["run"], &[]),
    ]);
    let built = jar(&[
        anonymous("p/Box$1", &["click"], CONTEXT),
        anonymous("p/Box$2", &["paint"], &[]),
        anonymous("p/Box$2$1", &["run"], &[]),
    ]);
    let aligned = align(&running, &built);
    assert_eq!(
        aligned.keys().collect::<Vec<_>>(),
        ["p/Box$1$1.class", "p/Box$1.class", "p/Box$2.class"]
    );
}

#[test]
fn a_build_with_the_same_anonymous_classes_is_left_as_it_is() {
    let running = jar(&[
        anonymous("p/Box$1", &["paint"], &[]),
        anonymous("p/Box$2", &["paint"], &[]),
    ]);
    assert_eq!(align(&running, &running), running);
}

#[test]
fn names_are_replaced_alone_and_in_descriptors_only() {
    let names = Names::from([
        ("p/C$1".to_owned(), "p/C$2".to_owned()),
        ("p/C$2".to_owned(), "p/C$1".to_owned()),
    ]);
    assert_eq!(replaced("p/C$1", &names).as_deref(), Some("p/C$2"));
    assert_eq!(
        replaced("(Lp/C$1;Lp/C$2;)Lp/C$10;", &names).as_deref(),
        Some("(Lp/C$2;Lp/C$1;)Lp/C$10;")
    );
    assert_eq!(replaced("p/C$10", &names), None);
}
