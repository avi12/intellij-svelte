//! The descriptors of other plugins' points.

use serde_json::{json, Value};
use toolchain::descriptor::{plan_point_descriptors_json, with_point_dependencies_json};

use crate::support::{answered, contributions_file, development};

const EMPTY: &str = "<idea-plugin>\n  <id>a</id>\n</idea-plugin>\n";

fn extensions() -> Value {
    json!([
        {
            "plugin": "JavaScript",
            "namespace": "JavaScript",
            "xml": ["<predefinedLibraryProvider implementation=\"a.B\"/>"]
        },
        {
            "plugin": "org.intellij.plugins.markdown",
            "namespace": "org.intellij.markdown",
            "xml": ["<fenceLanguageProvider implementation=\"a.C\"/>"]
        }
    ])
}

fn plan(extensions: &Value, required: &[&str]) -> Value {
    let input = json!({ "extensions": extensions, "required": required });
    answered(&plan_point_descriptors_json(&input.to_string()).unwrap())
}

#[test]
fn each_other_plugins_extensions_go_in_a_descriptor_behind_an_optional_dependency() {
    let planned = plan(&extensions(), &[]);
    assert_eq!(planned["lines"], json!([]));
    assert_eq!(
        planned["descriptors"][0]["text"],
        r#"<idea-plugin>
  <extensions defaultExtensionNs="JavaScript">
    <predefinedLibraryProvider implementation="a.B"/>
  </extensions>
</idea-plugin>
"#
    );
    let input = json!({ "pluginXml": EMPTY, "descriptors": planned["descriptors"] });
    let named = answered(&with_point_dependencies_json(&input.to_string()).unwrap());
    assert!(named.as_str().unwrap().contains(
        "<depends optional=\"true\" config-file=\"intellij-svelte-points-JavaScript.xml\">\
         JavaScript</depends>"
    ));
}

#[test]
fn a_required_plugin_and_the_platform_stay_in_plugin_xml() {
    let planned = plan(
        &json!([extensions()[0], { "namespace": "org.other", "xml": ["<thing/>"] }]),
        &["JavaScript"],
    );
    assert_eq!(planned["descriptors"], json!([]));
    let blocks = planned["lines"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|line| line.as_str().unwrap().starts_with("<extensions"))
        .count();
    assert_eq!(blocks, 2);
}

#[test]
fn in_development_the_jar_is_the_same_with_and_without_them() {
    let planned = plan(&json!([extensions()[0]]), &[]);
    let points = json!([{
        "name": "JavaScript.predefinedLibraryProvider",
        "area": "application",
        "isDynamic": true,
        "declaringPlugin": "JavaScript"
    }]);
    let with = development(
        EMPTY,
        json!({ "pointDescriptors": planned["descriptors"], "points": points }),
    );
    let without = development(EMPTY, json!({ "points": points }));
    assert_eq!(with["declaredFiles"], json!([]));
    let listed = contributions_file(&with);
    assert_eq!(
        listed["contributions"][0]["point"],
        "JavaScript.predefinedLibraryProvider"
    );
    assert_eq!(listed["contributions"][0]["isOptional"], true);
    assert!(with["pluginXml"]
        .as_str()
        .unwrap()
        .contains(">JavaScript</depends>"));
    assert!(!without["pluginXml"]
        .as_str()
        .unwrap()
        .contains("intellij-svelte-points-"));
}
