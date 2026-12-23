//! The closed sets TypeScript and Kotlin read from `src/protocol/names` are the engine's own.

use std::collections::BTreeSet;

use style_engine::selectors::parts::HostState;
use style_engine::values::registry;

const PARTS_TS: &str = include_str!("../../../../../src/protocol/names/parts.ts");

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
