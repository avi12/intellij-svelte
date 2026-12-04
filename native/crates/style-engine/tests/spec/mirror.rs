//! The closed sets TypeScript and Kotlin read from `src/protocol/names` are the engine's own.

use std::collections::BTreeSet;

use style_engine::selectors::parts::HostState;
use style_engine::values::registry;

const WIRE_KEYS_TS: &str = include_str!("../../../../../src/protocol/names/wire-keys.ts");
const PARTS_TS: &str = include_str!("../../../../../src/protocol/names/parts.ts");
const KEYS_RS: &str = include_str!("../../src/values/keys.rs");

// The text in double quotes on each line that `is_wanted` picks.
fn quoted(text: &str, is_wanted: impl Fn(&str) -> bool) -> BTreeSet<&str> {
    text.lines()
        .filter(|line| is_wanted(line))
        .filter_map(|line| line.split('"').nth(1))
        .collect()
}

fn block<'a>(text: &'a str, start: &str, end: &str) -> &'a str {
    let from = text.find(start).unwrap();
    let rest = &text[from..];
    &rest[..rest.find(end).unwrap()]
}

#[test]
fn the_wire_keys_agree() {
    let wire = block(KEYS_RS, "pub mod wire {", "pub mod engine {");
    let ours = quoted(wire, |line| line.contains("pub const"));
    let theirs = quoted(WIRE_KEYS_TS, |line| line.contains(": \""));
    assert_eq!(ours, theirs);
}

#[test]
fn the_parts_agree() {
    let named = block(PARTS_TS, "export const Part = {", "} as const;");
    let theirs = quoted(named, |line| line.contains(": \""));
    let ours: BTreeSet<&str> = registry()
        .pseudo_elements
        .iter()
        .map(|element| element.part)
        .collect();
    assert_eq!(ours, theirs);
}

#[test]
fn the_engine_reads_every_host_state() {
    let list = block(PARTS_TS, "export const HOST_STATES = [", "] as const;");
    let json = format!("{}]", &list[list.find('[').unwrap()..]);
    let states: Vec<HostState> = serde_json::from_str(&json).unwrap();
    assert_eq!(
        states,
        [HostState::Hover, HostState::Active, HostState::Focus]
    );
}
