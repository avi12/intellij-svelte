//! Parity with the TypeScript planner: `scripts/toolchain/dump-extension-fixtures.ts` runs it over the cases of
//! `src/extensions/**/*.test.ts` and writes what it gives to `tests/fixtures/extensions`; each test here asserts the
//! port gives the same.

use std::fs;
use std::path::{Path, PathBuf};

use serde_json::{json, Value};

use crate::extensions::jvm::kotlin_types::{
    kotlin_type, KotlinContext, TypeEnvironment, Unsupported,
};
use crate::extensions::jvm::signature::{parse_class_signature, parse_method_signature, Interner};
use crate::extensions::model::{IndexedModel, Model};
use crate::extensions::shape::kotlin::{kotlin_literal, kotlin_zero, write_kotlin_reader};
use crate::extensions::shape::ts_types::{shape_type, ts_type};
use crate::extensions::shape::{shape_of, Shape};
use crate::extensions::ExtensionModel;

const IDE_BUILD: &str = "WS-263.7307.202";

fn fixture(name: &str) -> Value {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures/extensions")
        .join(name);
    serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap()
}

fn outcome<T: serde::Serialize>(result: Result<T, String>) -> Value {
    match result {
        Ok(value) => json!({ "ok": value }),
        Err(error) => json!({ "error": error }),
    }
}

fn fixture_model() -> IndexedModel {
    let model: Model = serde_json::from_value(fixture("model.json")).unwrap();
    IndexedModel::new(model)
}

fn kotlin_reader(shape: &Shape) -> String {
    let mut out = String::new();
    write_kotlin_reader(&mut out, shape);
    out
}

fn text<'v>(value: &'v Value, key: &str) -> &'v str {
    value[key].as_str().unwrap()
}

#[test]
fn signatures_read_and_write_as_the_typescript_reader_does() {
    let jvm = fixture("jvm.json");
    let mut names = Interner::default();
    for case in jvm["methods"].as_array().unwrap() {
        let parsed = parse_method_signature(text(case, "signature"), &mut names);
        assert_eq!(outcome(parsed), case["result"], "{}", case["signature"]);
    }
    for case in jvm["classes"].as_array().unwrap() {
        let parsed = parse_class_signature(text(case, "signature"), &mut names);
        assert_eq!(outcome(parsed), case["result"], "{}", case["signature"]);
    }
    for case in jvm["kotlin"].as_array().unwrap() {
        let signature =
            parse_method_signature(&format!("(){}", text(case, "descriptor")), &mut names).unwrap();
        let arities = case["arity"].clone();
        let arity = move |name: &str| {
            arities[name]
                .as_u64()
                .map_or(0, |count| usize::try_from(count).unwrap())
        };
        let environment = TypeEnvironment::default();
        let written = kotlin_type(
            &signature.result,
            KotlinContext {
                environment: &environment,
                arity: &arity,
            },
        )
        .map_err(|Unsupported(reason)| reason);
        assert_eq!(outcome(written), case["result"], "{}", case["descriptor"]);
    }
}

#[test]
fn shapes_types_readers_and_literals_match() {
    let model = fixture_model();
    let shapes = fixture("shape.json");
    let mut names = Interner::default();
    let result_of = |signature: &str, names: &mut Interner| {
        parse_method_signature(signature, names).unwrap().result
    };
    for case in shapes["shapes"].as_array().unwrap() {
        let result = result_of(text(case, "signature"), &mut names);
        assert_eq!(
            ts_type(Some(&result), &model),
            text(case, "tsType"),
            "{}",
            case["signature"]
        );
        let actual = match shape_of(&result, case["isNullable"].as_bool().unwrap(), &model) {
            Err(reason) => json!({ "reason": reason }),
            Ok(shape) => json!({
                "shape": shape,
                "tsType": shape_type(&shape),
                "reader": kotlin_reader(&shape),
                "zero": kotlin_zero(&shape),
            }),
        };
        assert_eq!(
            actual, case["result"],
            "{} {}",
            case["signature"], case["isNullable"]
        );
    }
    for case in shapes["literals"].as_array().unwrap() {
        let result = result_of(text(case, "signature"), &mut names);
        let shape = shape_of(&result, case["isNullable"].as_bool().unwrap(), &model).unwrap();
        assert_eq!(
            outcome(kotlin_literal(&case["value"], &shape)),
            case["result"],
            "{case}"
        );
    }
}

fn assert_plan(model: &ExtensionModel, case: &Value) {
    let request = case["request"].to_string();
    let actual = match model.plan_extension(&request) {
        Ok(planned) => json!({ "ok": serde_json::from_str::<Value>(&planned).unwrap() }),
        Err(error) => json!({ "error": error.to_string() }),
    };
    assert_eq!(actual, case["result"], "{request}");
}

fn extension_model(path: &Path) -> ExtensionModel {
    ExtensionModel::from_json(&fs::read_to_string(path).unwrap()).unwrap()
}

#[test]
fn extensions_plan_as_the_typescript_planner_plans_them() {
    let model = extension_model(
        &Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/extensions/model.json"),
    );
    for case in fixture("plan.json").as_array().unwrap() {
        assert_plan(&model, case);
    }
}

#[test]
fn typings_and_sample_of_the_fixture_model_match() {
    let model = extension_model(
        &Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/extensions/model.json"),
    );
    let typings = fixture("typings.json");
    assert_eq!(model.render_typings(), text(&typings, "text"));
    let request = json!({ "count": 4, "catalog": typings["catalog"] }).to_string();
    let sample: Value = serde_json::from_str(&model.plan_sample(&request).unwrap()).unwrap();
    assert_eq!(sample, typings["sample"]);
}

fn cached_ide_model() -> Option<PathBuf> {
    let home = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME"))?;
    let path = PathBuf::from(home)
        .join(".intellij-svelte/models")
        .join(format!("{IDE_BUILD}.json"));
    path.exists().then_some(path)
}

#[test]
fn the_ide_model_plans_and_types_as_the_typescript_planner_does() {
    let Some(path) = cached_ide_model() else {
        eprintln!(
            "the model of {IDE_BUILD} is not cached: run `intellij-svelte metadata --ide <IDE>`"
        );
        return;
    };
    let model = extension_model(&path);
    let generated = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../../src/extensions/generated/extension-points.ts");
    assert!(
        model.render_typings() == fs::read_to_string(generated).unwrap(),
        "the typings differ"
    );
    let ide = fixture("ide.json");
    for case in ide["catalog"].as_array().unwrap() {
        assert_plan(&model, case);
    }
    let request =
        json!({ "count": ide["sample"]["count"], "catalog": fixture("typings.json")["catalog"] })
            .to_string();
    let sample: Value = serde_json::from_str(&model.plan_sample(&request).unwrap()).unwrap();
    assert_eq!(sample, ide["sample"]["results"]);
    let indexed = &model.0;
    for (point, expected) in indexed
        .model
        .extension_points
        .iter()
        .zip(ide["refusals"].as_array().unwrap())
    {
        let request = json!({
            "extension": {
                "point": point.name,
                "implementation": {},
                "options": { "attributes": crate::extensions::typings::sample::dummy_attributes(indexed, &point.name) },
            },
            "id": "every",
            "isStrict": false,
        });
        let actual = match model.plan_extension(&request.to_string()) {
            Ok(planned) => {
                let planned: Value = serde_json::from_str(&planned).unwrap();
                json!({ "point": point.name, "lines": text(&planned["kotlin"], "text").split('\n').count() })
            }
            Err(error) => json!({ "point": point.name, "error": error.to_string() }),
        };
        assert_eq!(&actual, expected);
    }
}
