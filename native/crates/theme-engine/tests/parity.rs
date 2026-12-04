//! The engine answers what the TypeScript answered, key order and message included: the fixtures
//! come from `scripts/theme/dump-engine-fixtures.ts`.

#![expect(
    clippy::unwrap_used,
    clippy::indexing_slicing,
    reason = "a malformed fixture should fail the test"
)]

use serde_json::{json, Value};
use theme_engine::entry::{
    build_themes_json, read_theme_style_json, render_scheme_xml_json, render_theme_json_json,
    resolve_themes_json,
};
use theme_engine::Result;

const GOLDEN: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../../src/theme/fixtures");

fn cases(name: &str) -> Vec<Value> {
    let path = format!("{}/tests/fixtures/{name}.json", env!("CARGO_MANIFEST_DIR"));
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}

// The answer as `{ok}` or `{error}` text, so that key order counts.
fn outcome(answer: Result<String>) -> String {
    match answer {
        Ok(text) => format!("{{\"ok\":{text}}}"),
        Err(error) => json!({ "error": error.to_string() }).to_string(),
    }
}

fn check(name: &str, answer: impl Fn(&Value) -> String) {
    let all = cases(name);
    let failures: Vec<String> = all
        .iter()
        .filter_map(|case| {
            let actual = answer(&case["input"]);
            let expected = case["expected"].to_string();
            let is_same = actual == expected;
            (!is_same).then(|| format!("{}\n got {actual}\n want {expected}", case["input"]))
        })
        .collect();
    assert!(
        failures.is_empty(),
        "{} of {} differ:\n{}",
        failures.len(),
        all.len(),
        failures.join("\n")
    );
}

// The first theme file's themes, as the TypeScript lists them for one file.
fn built(input: &Value) -> Result<String> {
    let answer = build_themes_json(&json!([input]).to_string())?;
    let files: Vec<Value> = serde_json::from_str(&answer)?;
    Ok(files[0].to_string())
}

#[test]
fn builds_theme_files_as_typescript_does() {
    check("builds", |input| outcome(built(input)));
}

#[test]
fn reads_stylesheets_as_typescript_does() {
    check("styles", |input| {
        outcome(read_theme_style_json(&input.to_string()))
    });
}

#[test]
fn resolves_and_renders_each_step_as_the_whole_does() {
    for case in cases("builds") {
        let Some(themes) = case["expected"]["ok"].as_array() else {
            continue;
        };
        let is_styled = case["input"].get("source").is_some();
        if is_styled {
            continue;
        }

        let resolved: Vec<Value> =
            serde_json::from_str(&resolve_themes_json(&case["input"].to_string()).unwrap())
                .unwrap();
        assert_eq!(resolved.len(), themes.len());
        for theme in themes {
            let text =
                |answer: String| serde_json::from_str::<Value>(&answer).unwrap()["text"].clone();
            let rendered = render_theme_json_json(&json!({ "json": theme["json"] }).to_string());
            assert_eq!(text(rendered.unwrap()), theme["themeJson"]);
            if let Some(scheme) = theme.get("scheme") {
                let rendered = render_scheme_xml_json(&scheme.to_string());
                assert_eq!(text(rendered.unwrap()), theme["schemeXml"]);
            }
        }
    }
}

// The golden files of the TypeScript test: the first case is its both-sides theme.
#[test]
fn matches_the_golden_files() {
    let input = &cases("builds")[0]["input"];
    let themes: Vec<Value> = serde_json::from_str(&built(input).unwrap()).unwrap();
    for theme in &themes {
        let slug = theme["slug"].as_str().unwrap();
        let golden = |name: String| {
            std::fs::read_to_string(format!("{GOLDEN}/{name}"))
                .unwrap()
                .replace("\r\n", "\n")
        };
        assert_eq!(theme["themeJson"], golden(format!("{slug}.theme.json")));
        assert_eq!(theme["schemeXml"], golden(format!("{slug}.xml")));
    }
}

#[test]
fn refuses_what_it_does_not_know() {
    let unknown = [
        r#"{"theme":{"name":"X","nope":1},"entrypointName":"a","pluginId":"b","vendor":"c","file":"d"}"#,
        r#"{"theme":{"name":"X"},"entrypointName":"a","pluginId":"b","vendor":"c","file":"d","nope":1}"#,
        r#"{"theme":{"name":"X","bevel":{"size":1,"nope":1}},"entrypointName":"a","pluginId":"b","vendor":"c","file":"d"}"#,
    ];
    for input in unknown {
        assert!(resolve_themes_json(input).is_err(), "{input}");
    }

    assert!(read_theme_style_json(r#"{"source":"","file":"a","nope":1}"#).is_err());
}
