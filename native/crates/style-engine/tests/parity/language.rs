//! Values, properties, selectors and media queries.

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
use style_engine::values::explain_declaration;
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
