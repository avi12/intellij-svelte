//! The closed sets TypeScript and Kotlin read from `src/protocol/names` are the engine's own.

use std::collections::BTreeSet;

use style_engine::selectors::parts::HostState;
use style_engine::values::registry;

// The last state a new one follows: `HostState::ScrolledLeft`.
const HOST_STATE_COUNT: usize = 11;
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
    let names = quoted(list, |line| line.contains('"'));
    let read = |name: &&str| serde_json::from_value::<HostState>(serde_json::json!(name));
    let states: Vec<HostState> = names.iter().map(read).map(Result::unwrap).collect();
    // Each is one of the engine's own, and none of the engine's own is left out.
    let written: BTreeSet<String> = states
        .iter()
        .map(|state| serde_json::to_string(state).unwrap())
        .collect();
    assert_eq!(written.len(), names.len());
    assert_eq!(names.len(), HOST_STATE_COUNT);
}
