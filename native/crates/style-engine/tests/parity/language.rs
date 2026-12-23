//! Values, properties, selectors and media queries: what the engine once read, it reads the same way. What it
//! did not read is not recorded, since it may learn to.

use crate::support::check;
use crate::support::fixture;
use crate::support::id_of;
use crate::support::report;
use crate::support::text;
use crate::support::tree_of;
use serde_json::json;
use serde_json::Value;
use style_engine::media::parse_media_query;
use style_engine::selectors::matches_selector;
use style_engine::selectors::parse_selector;
use style_engine::values::evaluate_value;
use style_engine::values::property_of;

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
        let wire = property_of(property)
            .and_then(|definition| definition.translate(value).ok())
            .map(|object| object.to_json());
        let name = format!("{property}: {value}");
        check(&mut failures, &name, &json!(wire), &case["wire"]);
    }

    report(&failures, values.len() + properties.len());
}

#[test]
fn selectors_and_media() {
    let mut failures = Vec::new();
    let selectors = fixture("selectors");
    for case in &selectors {
        let written = text(case, "text");
        let specificity = parse_selector(written)
            .map(|selector| selector.specificity)
            .ok();
        check(
            &mut failures,
            written,
            &json!(specificity),
            &case["specificity"],
        );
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
        check(&mut failures, written, &json!(error), &Value::Null);
    }

    report(&failures, selectors.len() + matches.len() + media.len());
}
