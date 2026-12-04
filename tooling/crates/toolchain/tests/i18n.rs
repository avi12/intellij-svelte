//! The i18n port answers what the TypeScript answers, case for case of its tests' fixtures.

#[cfg(test)]
mod common;

use common::{assert_outcome, cases, text_of, with_folder};
use serde_json::{json, Map, Value};
use toolchain::i18n::{
    apply_i18n_json, bidi_of, bundle_file, bundle_value, catalog_problems_json,
    format_message_json, locale_chain, localize_plugin_xml_json, normalize_locale,
    parse_catalog_json, read_i18n_json, render_properties_json, unused_messages_json, with_prelude,
    CatalogEntry,
};

/// The call's input: the fixture case without what it expects.
#[cfg(test)]
fn input_of(case: &Value, fields: &[&str]) -> String {
    let input: Map<String, Value> = fields
        .iter()
        .filter_map(|field| Some(((*field).to_owned(), case.get(field)?.clone())))
        .collect();
    text_of(&Value::Object(input))
}

#[test]
fn format_message_matches() {
    for case in cases("format.json") {
        let input = input_of(&case, &["entry", "substitutions"]);
        assert_outcome(format_message_json(&input), &case);
    }
}

#[test]
fn locales_match() {
    for case in cases("locale.json") {
        let locale = case["locale"].as_str().unwrap();
        let actual = json!({
            "locale": locale,
            "normalized": normalize_locale(locale),
            "chain": locale_chain(locale, "en"),
            "chainHe": locale_chain(locale, "he_IL"),
            "bidi": bidi_of(locale),
        });
        assert_eq!(text_of(&actual), text_of(&case));
    }
}

#[test]
fn parse_catalog_matches() {
    for case in cases("catalog.json") {
        let input = json!({ "text": case["text"], "file": "F" });
        assert_outcome(parse_catalog_json(&input.to_string()), &case);
    }
}

#[test]
fn catalog_problems_match() {
    for case in cases("problems.json") {
        let input = input_of(&case, &["catalogs", "defaultLocale"]);
        assert_outcome(catalog_problems_json(&input), &case);
    }
}

#[test]
fn unused_messages_match() {
    for case in cases("unused.json") {
        let input = input_of(&case, &["catalog", "sources"]);
        assert_outcome(unused_messages_json(&input), &case);
    }
}

#[test]
fn bundle_values_match() {
    for case in cases("bundle-value.json") {
        let entry: CatalogEntry = serde_json::from_value(case["entry"].clone()).unwrap();
        assert_eq!(bundle_value(&entry), case["out"], "{case}");
    }
}

#[test]
fn properties_match() {
    for case in cases("properties.json") {
        assert_outcome(render_properties_json(&case["lines"].to_string()), &case);
    }
}

#[test]
fn bundle_files_match() {
    for case in cases("bundle-file.json") {
        let out = bundle_file(
            case["bundle"].as_str().unwrap(),
            case["locale"].as_str().unwrap(),
            case["isDefault"].as_bool().unwrap(),
        );
        assert_eq!(out, case["out"], "{case}");
    }
}

#[test]
fn localized_plugin_xml_matches() {
    for case in cases("localize.json") {
        let input = input_of(&case, &["xml", "catalogs", "defaultLocale", "bundle"]);
        assert_outcome(localize_plugin_xml_json(&input), &case);
    }
}

#[test]
fn plan_matches() {
    for case in cases("plan.json") {
        let actual = with_folder(&case["files"], |root| {
            let read =
                read_i18n_json(&json!({ "root": root, "config": case["config"] }).to_string())?;
            let mut read: Value = serde_json::from_str(&read)?;
            let input = json!({ "pluginXml": case["xml"], "catalogs": read["catalogs"], "config": case["config"] });
            let applied: Value = serde_json::from_str(&apply_i18n_json(&input.to_string())?)?;
            read["applied"] = applied;
            Ok(read.to_string())
        });
        assert_outcome(actual, &case);
    }
}

#[test]
fn prelude_matches() {
    for case in cases("prelude.json") {
        let out = with_prelude(case["prelude"].as_str(), case["source"].as_str().unwrap());
        assert_eq!(out, case["out"], "{case}");
    }
}
