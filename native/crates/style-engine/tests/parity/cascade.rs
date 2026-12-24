//! One element's computed style.

use crate::support::check;
use crate::support::fixture;
use crate::support::id_of;
use crate::support::report;
use crate::support::size;
use crate::support::text;
use crate::support::tree_of;
use serde_json::json;
use serde_json::Value;
use std::collections::HashMap;
use style_engine::cascade;
use style_engine::environment;
use style_engine::stylesheet::parse_stylesheet;
use style_engine::values::units::Units;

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

fn containers_of(recorded: &Value) -> Vec<cascade::ContainerRef> {
    let container = |entry: &Value| cascade::ContainerRef {
        id: id_of(&entry["id"]),
        names: serde_json::from_value(entry["names"].clone()).unwrap(),
        containment: if entry["isInlineOnly"].as_bool().unwrap() {
            cascade::Containment::InlineSize
        } else {
            cascade::Containment::Size
        },
        is_scroll_state: false,
        units: Units::default(),
        style: None,
    };
    recorded.as_array().unwrap().iter().map(container).collect()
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
                containers: containers_of(&recorded["containers"]),
                ..cascade::ComputedStyle::default()
            });
        let result = cascade::compute_style(cascade::Input {
            tree: &tree,
            id: id_of(&case["element"]),
            container_id: case["containerId"]
                .as_i64()
                .and_then(|found| u32::try_from(found).ok())
                .unwrap_or(u32::MAX),
            parent: parent.as_ref(),
            before: None,
            rules: &cascade::RuleSet::new(parsed),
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
            .filter(|found| found.is_sized())
            .map(|found| {
                let is_inline_only = found.containment == cascade::Containment::InlineSize;
                json!({"id": found.id, "names": found.names, "isInlineOnly": is_inline_only})
            })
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
