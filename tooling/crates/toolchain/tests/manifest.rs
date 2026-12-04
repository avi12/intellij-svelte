//! The manifest port answers what the TypeScript answers, case for case of the fixtures, and
//! names the mistake in a `declarative` that does not check.

#[cfg(test)]
mod common;

use common::{assert_outcome, cases, text_of, with_folder};
use serde_json::{json, Value};
use toolchain::manifest::{
    parse_declarative_json, plan_declared_json, plan_resources_json, render_declarative_json,
};

/// The project the resource fixtures plan from.
#[cfg(test)]
fn resource_files() -> Value {
    json!({ "themes/dark.theme.json": "{}", "Keys.xml": "<keymap/>", "a.xml": "<a/>" })
}

#[test]
fn declarative_parses_and_renders_alike() {
    for case in cases("render.json") {
        let parsed = parse_declarative_json(&case["input"].to_string()).unwrap();
        assert_eq!(parsed, text_of(&case["parsed"]));
        let out = text_of(&case["out"]);
        assert_eq!(
            render_declarative_json(&case["parsed"].to_string()).unwrap(),
            out
        );
        assert_eq!(
            render_declarative_json(&case["input"].to_string()).unwrap(),
            out
        );
    }
}

#[test]
fn resources_plan_alike() {
    for case in cases("resources.json") {
        let actual = with_folder(&resource_files(), |root| {
            plan_resources_json(
                &json!({ "resources": case["resources"], "root": root }).to_string(),
            )
        });
        assert_outcome(actual, &case);
    }
}

#[test]
fn declared_joins_resources_descriptors_and_languages() {
    let render = cases("render.json");
    let resources = cases("resources.json");
    let (rendered, planned) = (&render[1], &resources[0]);
    let actual = with_folder(&resource_files(), |root| {
        let input = json!({
            "declarative": rendered["input"],
            "resources": planned["resources"],
            "root": root,
            "languages": { "lines": ["<x/>"], "bundledPlugins": ["p"] }
        });
        plan_declared_json(&input.to_string())
    })
    .unwrap();
    let mut lines = rendered["out"]["lines"].as_array().unwrap().clone();
    lines.push(json!("<x/>"));
    let mut files = planned["ok"].as_array().unwrap().clone();
    files.extend(rendered["out"]["files"].as_array().unwrap().iter().cloned());
    let expected = json!({
        "rootAttributes": rendered["out"]["rootAttributes"],
        "lines": lines,
        "files": files,
        "bundledPlugins": ["p"]
    });
    assert_eq!(actual, text_of(&expected));
}

/// The message a `declarative` that does not check stops with.
#[cfg(test)]
fn mistake(declarative: &Value) -> String {
    parse_declarative_json(&declarative.to_string())
        .unwrap_err()
        .to_string()
}

#[test]
fn an_unknown_attribute_names_the_point_and_what_it_takes() {
    let message =
        mistake(&json!({ "extensions": { "com.intellij.registryKey": [{ "kee": "x" }] } }));
    assert_eq!(
        message,
        "extensions.com.intellij.registryKey.0: \"kee\" is not an attribute of com.intellij.registryKey; there is: defaultValue, description, id, key, order, os, overrides, restartRequired"
    );
}

#[test]
fn an_unknown_point_lists_the_close_ones() {
    let message = mistake(&json!({ "extensions": { "com.intellij.registry": [] } }));
    assert!(
        message
            .starts_with("extensions: \"com.intellij.registry\" is not an extension point of WS-"),
        "{message}"
    );
    assert!(
        message.ends_with("there is: com.intellij.registryKey"),
        "{message}"
    );
}

#[test]
fn values_are_checked_against_their_type() {
    let wrong_type = json!({ "extensions": { "com.intellij.experimentalFeature": [{ "id": "f", "percentOfUsers": 1.5 }] } });
    assert_eq!(
        mistake(&wrong_type),
        "extensions.com.intellij.experimentalFeature.0.percentOfUsers: Invalid input: expected int, received number"
    );
    let missing = json!({ "extensions": { "com.intellij.registryKey": [{ "key": "k", "description": "d" }] } });
    assert_eq!(
        mistake(&missing),
        "extensions.com.intellij.registryKey.0.defaultValue: Invalid input: expected string, received undefined"
    );
    let option = json!({ "extensions": { "com.intellij.notificationGroup": [{ "id": "g", "displayType": "LOUD" }] } });
    assert!(mistake(&option)
        .contains("displayType: Invalid option: expected one of \"NONE\"|\"BALLOON\""));
}

#[test]
fn the_refinements_say_the_fix() {
    let required = json!({ "depends": [{ "plugin": "p", "configFile": "x.xml" }] });
    assert_eq!(
        mistake(&required),
        "depends.0: extensions and configFile belong to an optional dependency: add isOptional: true"
    );
    let both = json!({ "depends": [{ "plugin": "p", "isOptional": true, "configFile": "x.xml", "extensions": {} }] });
    assert!(mistake(&both).starts_with("depends.0: an optional dependency has one descriptor"));
    let file =
        json!({ "depends": [{ "plugin": "p", "isOptional": true, "configFile": "a/x.xml" }] });
    assert_eq!(
        mistake(&file),
        "depends.0.configFile: a config file is a file name in META-INF, like css-support.xml"
    );
    let point = json!({ "extensionPoints": [{ "name": "n" }] });
    assert_eq!(
        mistake(&point),
        "extensionPoints.0: an extension point has either interface or beanClass"
    );
    let date = json!({ "productDescriptor": { "code": "C", "releaseDate": "2026-01-31", "releaseVersion": "1" } });
    assert_eq!(
        mistake(&date),
        "productDescriptor.releaseDate: a release date is YYYYMMDD, like 20260131"
    );
    assert_eq!(
        mistake(&json!({ "url": "example.com" })),
        "url: Invalid URL"
    );
    assert_eq!(
        mistake(&json!({ "incompatibleWith": [""] })),
        "incompatibleWith.0: Too small: expected string to have >=1 characters"
    );
}
