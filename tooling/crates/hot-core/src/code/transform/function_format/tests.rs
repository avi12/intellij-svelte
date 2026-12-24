use std::fs;
use std::path::PathBuf;

use crate::code::transform::function_format::{to_function_format, Reach};
use crate::module_id::ModuleId;

fn fixtures() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/function-format")
}

fn convert(source: &str) -> String {
    let id: ModuleId = serde_json::from_str(r#""C:/p/main.js""#).unwrap();
    to_function_format(&id, source, Reach::Evaluator)
        .unwrap_or_else(|error| panic!("{error}: {source}"))
}

/// Every `<name>.input` of the fixtures becomes `<name>.output`; `BLESS=1` writes them, which
/// a change of the format asks to be read again.
#[test]
fn every_fixture_converts_to_its_expected_output() {
    let mut checked = 0;
    for entry in fs::read_dir(fixtures()).unwrap() {
        let input = entry.unwrap().path();
        let Some(name) = input.file_name().and_then(|name| name.to_str()) else {
            continue;
        };
        let Some(stem) = name.strip_suffix(".input") else {
            continue;
        };
        let output = input.with_file_name(format!("{stem}.output"));
        let converted = convert(&fs::read_to_string(&input).unwrap());
        if std::env::var_os("BLESS").is_some() {
            fs::write(&output, &converted).unwrap();
        }
        let expected = fs::read_to_string(&output).unwrap_or_default();
        assert_eq!(converted, expected, "{stem}");
        checked += 1;
    }
    assert!(checked >= 10, "{checked}");
}

#[test]
fn a_top_level_class_tells_the_evaluator_of_its_instances_and_its_newest_version() {
    let converted = convert(
        "class Panel { #secret = 1; title = \"one\"; }
class Plain { name = 1; }",
    );
    // Tracked by a call in the constructor, so no field shows on the instance and a frozen base class is no hindrance, and flagged when it holds a #private member
    assert!(
        converted.contains("__vite_ssr_tracked__(this,\"Panel\",true)"),
        "{converted}"
    );
    assert!(
        converted.contains("__vite_ssr_tracked__(this,\"Plain\",false)"),
        "{converted}"
    );
    // Its public field is filled in on an instance that lacks it, from its own initializer
    assert!(converted
        .contains("if(!(\"name\" in __vite_ssr_instance__)){__vite_ssr_instance__[\"name\"]=(function(){return (1);}).call(__vite_ssr_instance__);}"));
    // And the newest class is told after its declaration, with whether it has #private members
    assert!(
        converted.contains("__vite_ssr_class__(\"Panel\", Panel, true, __vite_ssr_fields_0__)"),
        "{converted}"
    );
    // Asking `typeof` first, so an evaluator without the helpers sees no change
    assert!(converted.contains("typeof __vite_ssr_class__===\"function\""));
}

#[test]
fn no_line_moves() {
    for entry in fs::read_dir(fixtures()).unwrap() {
        let input = entry.unwrap().path();
        if !input.to_string_lossy().ends_with(".input") {
            continue;
        }
        let source = fs::read_to_string(&input).unwrap();
        let converted = convert(&source);
        // What fills in fields follows the last statement: only a comment may be below it
        let own = converted.split_once("function __vite_ssr_fields_");
        let statements = source.split("// After").next().unwrap_or_default();
        let (expected, found) = match own {
            Some((own, _)) => (statements.trim_end(), own),
            None => (&*source, &*converted),
        };
        assert_eq!(
            expected.matches('\n').count(),
            found.matches('\n').count(),
            "{}",
            input.display()
        );
    }
}
