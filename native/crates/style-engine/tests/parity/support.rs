//! What every suite reads fixtures and compares them with.

use serde_json::json;
use serde_json::Value;
use style_engine::selectors::parts::HostState;
use style_engine::stylesheet::Declaration;
use style_engine::Tree;

pub(crate) const SHOWN_FAILURES: usize = 8;

pub(crate) fn fixture(name: &str) -> Vec<Value> {
    let path = format!("{}/tests/fixtures/{name}.json", env!("CARGO_MANIFEST_DIR"));
    let text = std::fs::read_to_string(path).unwrap();
    serde_json::from_str(&text).unwrap()
}

pub(crate) fn text<'a>(value: &'a Value, key: &str) -> &'a str {
    value[key].as_str().unwrap()
}

pub(crate) fn id_of(value: &Value) -> u32 {
    u32::try_from(value.as_u64().unwrap()).unwrap()
}

pub(crate) fn ids(value: &Value) -> Vec<u32> {
    value.as_array().unwrap().iter().map(id_of).collect()
}

pub(crate) fn report(failures: &[String], total: usize) {
    let shown: Vec<&String> = failures.iter().take(SHOWN_FAILURES).collect();
    assert!(
        failures.is_empty(),
        "{} of {total} differ: {shown:#?}",
        failures.len()
    );
}

pub(crate) fn check(failures: &mut Vec<String>, case: &str, actual: &Value, expected: &Value) {
    let is_different = actual != expected;
    if is_different {
        failures.push(format!("{case}: got {actual} wanted {expected}"));
    }
}

pub(crate) fn size(value: &Value) -> f64 {
    value.as_f64().unwrap_or(f64::INFINITY)
}

pub(crate) fn tree_of(nodes: &Value) -> Tree {
    let mut tree = Tree::new();
    let nodes = nodes.as_array().unwrap();
    for node in nodes {
        let id = id_of(&node["id"]);
        tree.create(id, text(node, "name"));
        for (name, value) in node["attributes"].as_object().unwrap() {
            tree.set_attribute(id, name, value.clone());
        }
    }

    for node in nodes {
        let id = id_of(&node["id"]);
        let parent = node["parent"].as_u64().map(|_| id_of(&node["parent"]));
        tree.link(id, parent, ids(&node["children"]));
        let states: Vec<HostState> = serde_json::from_value(node["states"].clone()).unwrap();
        tree.set_states(
            id,
            style_engine::selectors::parts::HostStates::from_states(&states),
        );
    }

    tree
}

pub(crate) fn declarations(list: &[Declaration]) -> Value {
    list.iter()
        .map(|found| json!({"property": found.property, "value": found.value, "isImportant": found.is_important}))
        .collect()
}
