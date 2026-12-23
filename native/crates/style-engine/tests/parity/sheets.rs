//! Whole stylesheets that the engine reads without a problem.

use crate::support::check;
use crate::support::declarations;
use crate::support::fixture;
use crate::support::report;
use crate::support::text;
use serde_json::json;
use serde_json::Value;
use style_engine::stylesheet::parse_stylesheet;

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
                    "hasScope": rule.scopes.iter().any(|scope| !scope.limits.is_empty()),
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
        check(&mut failures, name, &json!(sheet.problems), &json!([]));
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
