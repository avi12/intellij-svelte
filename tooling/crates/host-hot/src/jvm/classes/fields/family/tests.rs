use crate::jvm::classes::fixture::{class_file_as, Source};
use crate::jvm::classes::hold::split;
use crate::jvm::classes::jar::Entries;
use crate::jvm::classes::parse::{parse, ACC_PRIVATE};

const LATEST_BODY: u32 = 3;
const INTERFACE: u16 = 0x0601;
const CLASS: u16 = 1;

fn source(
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

/// `p/Impl` holds a field, so no new class could take the place of the one that lives.
fn implementer(body: u32) -> (String, Vec<u8>) {
    let source = Source {
        fields: &[("item", ACC_PRIVATE)],
        ..source("p/Impl", &["a"], &[], body)
    };
    (
        "p/Impl.class".to_owned(),
        class_file_as(&source, CLASS, &["p/I"]),
    )
}

fn interface(methods: &'static [&'static str]) -> (String, Vec<u8>) {
    let file = class_file_as(&source("p/I", methods, &[], 1), INTERFACE, &[]);
    ("p/I.class".to_owned(), file)
}

fn user(calls: &'static [(&'static str, &'static str)], body: u32) -> (String, Vec<u8>) {
    let file = class_file_as(&source("p/User", &["u"], calls, body), CLASS, &[]);
    ("p/User.class".to_owned(), file)
}

fn parsed(entries: &Entries, entry: &str) -> crate::jvm::classes::parse::Class {
    parse(&entries[entry]).unwrap()
}

fn reshaped() -> (Entries, Entries) {
    let running: Entries = [interface(&["a"]), implementer(1), user(&[("p/I", "a")], 1)].into();
    let built: Entries = [
        interface(&["a", "more"]),
        implementer(2),
        user(&[("p/I", "a"), ("p/I", "more")], 1),
    ]
    .into();
    (running, built)
}

#[test]
fn the_implementers_of_a_reshaped_interface_swap_and_keep_their_objects() {
    let (running, built) = reshaped();
    let found = split(&running, &built, false);
    assert!(found.held.is_empty(), "{:?}", found.held);
    // The class a living object has is redefined, and still implements the first name
    assert_eq!(found.merged["p/Impl.class"], built["p/Impl.class"]);
    assert_eq!(
        parsed(&found.merged, "p/Impl.class").shape.interfaces,
        ["p/I"]
    );
    assert_eq!(found.merged["p/I.class"], running["p/I.class"]);
}

#[test]
fn the_new_version_extends_the_first_one_and_what_checks_a_type_keeps_the_first_name() {
    let (running, built) = reshaped();
    let found = split(&running, &built, false);
    let version = parsed(&found.merged, "p/I$$v1.class");
    assert_eq!(version.shape.interfaces, ["p/I"]);
    assert!(version
        .shape
        .members
        .keys()
        .any(|member| member.name == "more"));
    // Nothing that tells an object's type names the new version
    let types = parsed(&found.merged, "p/Impl.class").types;
    assert!(!types.contains("p/I$$v1"));
}

#[test]
fn a_call_goes_to_the_version_that_has_the_method() {
    let (running, built) = reshaped();
    let found = split(&running, &built, false);
    let references = parsed(&found.merged, "p/User.class").references;
    let owners: Vec<(&str, &str)> = references
        .iter()
        .map(|(owner, member)| (owner.as_str(), member.name.as_str()))
        .collect();
    // An object made before the swap has `a`, and not `more`
    assert!(owners.contains(&("p/I", "a")));
    assert!(owners.contains(&("p/I$$v1", "more")));
}

#[test]
fn a_class_made_after_the_swap_implements_the_newest_version() {
    let (running, mut built) = reshaped();
    let fresh = source("p/Fresh", &["a", "more"], &[], 1);
    built.insert(
        "p/Fresh.class".to_owned(),
        class_file_as(&fresh, CLASS, &["p/I"]),
    );
    let found = split(&running, &built, false);
    let made = parsed(&found.merged, "p/Fresh.class");
    assert_eq!(made.shape.interfaces, ["p/I$$v1"]);
}

#[test]
fn a_later_edit_extends_the_one_before_and_the_first() {
    let (running, built) = reshaped();
    let first = split(&running, &built, false);
    let again: Entries = [
        interface(&["a", "more", "last"]),
        implementer(LATEST_BODY),
        user(&[("p/I", "last")], 1),
    ]
    .into();
    let next = split(&first.merged, &again, false);
    assert!(next.held.is_empty(), "{:?}", next.held);
    let version = parsed(&next.merged, "p/I$$v2.class");
    assert_eq!(version.shape.interfaces, ["p/I", "p/I$$v1"]);
    assert_eq!(
        parsed(&next.merged, "p/Impl.class").shape.interfaces,
        ["p/I"]
    );
}
