//! The engine answers what the TypeScript engine answered, as `scripts/style-engine` recorded it.

#![expect(
    clippy::unwrap_used,
    reason = "a malformed fixture should fail the test"
)]

use std::collections::HashMap;

use serde_json::{json, Value};
use style_engine::engine::{Engine, Operation, Source};
use style_engine::media::parse_media_query;
use style_engine::selectors::parts::HostState;
use style_engine::selectors::{matches_selector, parse_selector};
use style_engine::stylesheet::{parse_stylesheet, Declaration};
use style_engine::values::{evaluate_value, explain_declaration, property_of};
use style_engine::{cascade, environment, Tree};

const SHOWN_FAILURES: usize = 8;

fn fixture(name: &str) -> Vec<Value> {
    let path = format!("{}/tests/fixtures/{name}.json", env!("CARGO_MANIFEST_DIR"));
    let text = std::fs::read_to_string(path).unwrap();
    serde_json::from_str(&text).unwrap()
}

fn text<'a>(value: &'a Value, key: &str) -> &'a str {
    value[key].as_str().unwrap()
}

fn id_of(value: &Value) -> u32 {
    u32::try_from(value.as_u64().unwrap()).unwrap()
}

fn ids(value: &Value) -> Vec<u32> {
    value.as_array().unwrap().iter().map(id_of).collect()
}

fn report(failures: &[String], total: usize) {
    let shown: Vec<&String> = failures.iter().take(SHOWN_FAILURES).collect();
    assert!(
        failures.is_empty(),
        "{} of {total} differ: {shown:#?}",
        failures.len()
    );
}

fn check(failures: &mut Vec<String>, case: &str, actual: &Value, expected: &Value) {
    let is_different = actual != expected;
    if is_different {
        failures.push(format!("{case}: got {actual} wanted {expected}"));
    }
}

fn tree_of(nodes: &Value) -> Tree {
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

fn declarations(list: &[Declaration]) -> Value {
    list.iter()
        .map(|found| json!({"property": found.property, "value": found.value, "isImportant": found.is_important}))
        .collect()
}

#[test]
fn values_and_properties() {
    let mut failures = Vec::new();
    let values = fixture("values");
    for case in &values {
        let actual = evaluate_value(text(case, "value"), case["isDark"].as_bool().unwrap());
        check(
            &mut failures,
            text(case, "value"),
            &json!(actual),
            &case["expected"],
        );
    }

    let properties = fixture("properties");
    for case in &properties {
        let (property, value) = (text(case, "property"), text(case, "value"));
        let translation = property_of(property).map(|definition| definition.translate(value));
        let (wire, error) = match translation {
            Some(Ok(object)) => (json!(object.to_json()), Value::Null),
            Some(Err(reason)) => (Value::Null, json!(reason)),
            None => (Value::Null, Value::Null),
        };
        let name = format!("{property}: {value}");
        check(&mut failures, &name, &wire, &case["wire"]);
        check(&mut failures, &name, &error, &case["error"]);
        let explained = json!(explain_declaration(property, value));
        check(&mut failures, &name, &explained, &case["explained"]);
    }

    report(&failures, values.len() + properties.len());
}

#[test]
fn selectors_and_media() {
    let mut failures = Vec::new();
    let selectors = fixture("selectors");
    for case in &selectors {
        let written = text(case, "text");
        let (error, specificity) = match parse_selector(written) {
            Ok(selector) => (Value::Null, json!(selector.specificity)),
            Err(reason) => (json!(reason), Value::Null),
        };
        check(&mut failures, written, &error, &case["error"]);
        check(&mut failures, written, &specificity, &case["specificity"]);
    }

    let matches = fixture("matches");
    for case in &matches {
        let written = text(case, "selector");
        let selector = parse_selector(written).unwrap();
        let tree = tree_of(&case["nodes"]);
        let actual = matches_selector(&selector, &tree, id_of(&case["element"]));
        check(&mut failures, written, &json!(actual), &case["expected"]);
    }

    let media = fixture("media");
    for case in &media {
        let written = text(case, "text");
        let error = parse_media_query(written).err();
        check(&mut failures, written, &json!(error), &case["error"]);
    }

    report(&failures, selectors.len() + matches.len() + media.len());
}

#[test]
fn stylesheets() {
    let sheets = fixture("sheets");
    let cases = fixture("stylesheets");
    let mut failures = Vec::new();
    for case in &cases {
        let source = &sheets[usize::try_from(case["sheet"].as_u64().unwrap()).unwrap()];
        let sheet = parse_stylesheet(
            text(source, "css"),
            text(source, "file"),
            source["scope"].as_str(),
        );
        let rules: Vec<Value> = sheet
            .rules
            .iter()
            .map(|rule| {
                json!({
                    "selectorText": rule.selector_text,
                    "declarations": declarations(&rule.declarations),
                    "layer": rule.layer,
                    "media": rule.media.len(),
                    "containers": rule.containers.len(),
                    "hasScope": rule.scope.is_some(),
                    "specificities": rule.selectors.iter().map(|found| found.specificity).collect::<Vec<_>>(),
                    "parts": rule.selectors.iter()
                        .map(|found| found.pseudo_element.map(style_engine::selectors::parts::Part::name))
                        .collect::<Vec<_>>(),
                    "stateful": rule.selectors.iter().map(|found| found.is_stateful).collect::<Vec<_>>(),
                })
            })
            .collect();
        let keyframes: Vec<Value> = sheet
            .keyframes
            .iter()
            .map(|(name, frames)| {
                let steps: Vec<Value> = frames
                    .iter()
                    .map(|frame| {
                        let is_whole = frame.offset.fract() == 0.0;
                        let offset = if is_whole {
                            json!(format!("{}", frame.offset).parse::<i64>().unwrap())
                        } else {
                            json!(frame.offset)
                        };
                        json!({"offset": offset, "declarations": declarations(&frame.declarations)})
                    })
                    .collect();
                json!([name, steps])
            })
            .collect();
        let name = text(source, "css");
        let expected = &case["expected"];
        check(&mut failures, name, &json!(rules), &expected["rules"]);
        check(
            &mut failures,
            name,
            &json!(sheet.problems),
            &expected["problems"],
        );
        check(
            &mut failures,
            name,
            &json!(sheet.layers),
            &expected["layers"],
        );
        check(
            &mut failures,
            name,
            &json!(keyframes),
            &expected["keyframes"],
        );
        check(
            &mut failures,
            name,
            &json!(sheet.has_relational),
            &expected["hasRelational"],
        );
    }

    report(&failures, cases.len());
}

fn size(value: &Value) -> f64 {
    value.as_f64().unwrap_or(f64::INFINITY)
}

fn environment_of(recorded: &Value) -> environment::Environment {
    let mut host = recorded.clone();
    let fields = host.as_object_mut().unwrap();
    let unknown: Vec<String> = serde_json::from_value(fields.remove("unknown").unwrap()).unwrap();
    let mut flag = |key: &str, on: &str, off: &str| {
        let is_on = fields.remove(key).unwrap().as_bool().unwrap();
        json!(if is_on { on } else { off })
    };
    let motion = flag("isReducedMotion", "reduce", "no-preference");
    let transparency = flag("isReducedTransparency", "reduce", "no-preference");
    let forced = flag("isForcedColors", "active", "none");
    let is_dark = fields.remove("isDark").unwrap().as_bool().unwrap();
    let width = size(&fields.remove("width").unwrap());
    let height = size(&fields.remove("height").unwrap());
    fields.insert("reducedMotion".into(), motion);
    fields.insert("reducedTransparency".into(), transparency);
    fields.insert("forcedColors".into(), forced);
    fields.insert("locale".into(), json!("en"));
    let mut found = environment::Environment::default();
    found.apply_host(&serde_json::from_value(host).unwrap());
    found.is_dark = is_dark;
    found.width = width;
    found.height = height;
    found.unknown = unknown.into_iter().map(|name| &*name.leak()).collect();
    found
}

#[test]
fn cascades() {
    let sheets = fixture("sheets");
    let cases = fixture("cascade");
    let mut failures = Vec::new();
    for (i_case, case) in cases.iter().enumerate() {
        let parsed: Vec<_> = case["sheets"]
            .as_array()
            .unwrap()
            .iter()
            .map(|index| {
                let source = &sheets[usize::try_from(index.as_u64().unwrap()).unwrap()];
                std::sync::Arc::new(parse_stylesheet(
                    text(source, "css"),
                    text(source, "file"),
                    source["scope"].as_str(),
                ))
            })
            .collect();
        let tree = tree_of(&case["nodes"]);
        let environment = environment_of(&case["environment"]);
        let sizes: HashMap<u32, cascade::BoxSize> = case["sizes"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|entry| !entry[1].is_null())
            .map(|entry| {
                let found = cascade::BoxSize {
                    width: size(&entry[1]["width"]),
                    height: size(&entry[1]["height"]),
                };
                (id_of(&entry[0]), found)
            })
            .collect();
        let parent = case["parent"]
            .as_object()
            .map(|recorded| cascade::ComputedStyle {
                custom: recorded["custom"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|pair| serde_json::from_value::<(String, String)>(pair.clone()).unwrap())
                    .collect(),
                wire: wire_of(&recorded["wire"]),
                containers: recorded["containers"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|entry| cascade::ContainerRef {
                        id: id_of(&entry["id"]),
                        names: serde_json::from_value(entry["names"].clone()).unwrap(),
                        is_inline_only: entry["isInlineOnly"].as_bool().unwrap(),
                    })
                    .collect(),
            });
        let result = cascade::compute_style(cascade::Input {
            tree: &tree,
            id: id_of(&case["element"]),
            container_id: case["containerId"]
                .as_i64()
                .and_then(|found| u32::try_from(found).ok())
                .unwrap_or(u32::MAX),
            parent: parent.as_ref(),
            rules: &cascade::RuleSet::new(parsed.clone()),
            environment: &environment,
            sizes: &sizes,
        });
        let name = format!("case {i_case}");
        let expected = &case["expected"];
        check(
            &mut failures,
            &name,
            &json!(result.style.wire.to_json()),
            &expected["wire"],
        );
        check(
            &mut failures,
            &name,
            &json!(result.problems),
            &expected["problems"],
        );
        let containers: Vec<Value> = result
            .style
            .containers
            .iter()
            .map(|found| json!({"id": found.id, "names": found.names, "isInlineOnly": found.is_inline_only}))
            .collect();
        check(
            &mut failures,
            &name,
            &json!(containers),
            &expected["containers"],
        );
    }

    report(&failures, cases.len());
}

fn wire_of(written: &Value) -> style_engine::javascript::object::JsObject {
    use style_engine::javascript::object::{JsObject, WireValue};

    fn convert(value: &Value) -> WireValue {
        match value {
            Value::Number(number) => WireValue::Number(number.as_f64().unwrap()),
            Value::String(found) => WireValue::Text(found.clone()),
            Value::Array(items) => WireValue::List(
                items
                    .iter()
                    .map(|item| item.as_str().unwrap().to_owned())
                    .collect(),
            ),
            Value::Object(fields) => {
                let mut object = JsObject::new();
                for (key, found) in fields {
                    object.insert(key.clone(), convert(found));
                }

                WireValue::Object(object)
            }
            _ => WireValue::Null,
        }
    }

    // `serde_json` keeps the written key order, which inheritance preserves.
    match convert(written) {
        WireValue::Object(object) => object,
        _ => JsObject::new(),
    }
}

#[test]
fn styler_scenarios() {
    let scenarios = fixture("styler");
    let mut failures = Vec::new();
    for scenario in &scenarios {
        let mut engine = Engine::new();
        for step in scenario["steps"].as_array().unwrap() {
            match text(step, "kind") {
                "stylesheet" => engine.set_stylesheets(&[Source {
                    file: text(step, "file"),
                    css: text(step, "css"),
                    scope: step["scope"].as_str(),
                }]),
                "ops" => {
                    let ops: Vec<Operation> = serde_json::from_value(step["ops"].clone()).unwrap();
                    engine.apply(ops);
                }
                "dark" => engine.set_dark(step["isDark"].as_bool().unwrap()),
                "resize" => engine.resize(
                    id_of(&step["id"]),
                    cascade::BoxSize {
                        width: size(&step["width"]),
                        height: size(&step["height"]),
                    },
                ),
                "states" => {
                    let states: Vec<HostState> =
                        serde_json::from_value(step["states"].clone()).unwrap();
                    engine.set_states(id_of(&step["id"]), &states);
                }
                "flush" => {
                    let result = engine.flush();
                    let expected = &step["expected"];
                    let name = text(scenario, "name");
                    check(
                        &mut failures,
                        name,
                        &json!(result.styles),
                        &expected["styles"],
                    );
                    check(
                        &mut failures,
                        name,
                        &json!(result.states_wanted),
                        &expected["statesWanted"],
                    );
                    check(
                        &mut failures,
                        name,
                        &json!(result.problems),
                        &expected["problems"],
                    );
                    let mut sizes_wanted = [result.roots, result.containers].concat();
                    sizes_wanted.sort_unstable();
                    let mut wanted = ids(&expected["sizesWanted"]);
                    wanted.sort_unstable();
                    check(&mut failures, name, &json!(sizes_wanted), &json!(wanted));
                }
                other => failures.push(format!("unknown step {other}")),
            }
        }
    }

    report(&failures, scenarios.len());
}
