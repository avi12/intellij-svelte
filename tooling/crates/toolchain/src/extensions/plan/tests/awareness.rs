//! What a generated class says about a project that has no index, by its base type and what its file gives.

use serde_json::{json, Value};

use crate::extensions::shape::adapters::adapter_for;
use crate::extensions::ExtensionModel;

const MARKED: &str = ", com.avi12.intellijsvelte.extensions.HostExtension";
const REGISTERED: &str = "com.avi12.intellijsvelte.generated.ExtDemo";

fn described(name: &str, kind: &str, super_types: &[&str], members: &Value) -> Value {
    json!({ "name": name, "kind": kind, "superTypes": super_types, "apiStatus": [], "members": members })
}

fn member(name: &str, descriptor: &str) -> Value {
    json!({
        "name": name, "jvmDescriptor": descriptor, "parameters": [], "isStatic": false,
        "isAbstract": false, "isSuspend": false, "apiStatus": [],
    })
}

/// Plans an extension of a point whose base type is `demo.Base`, one of the types given.
fn plan(base: &Value, extension: &Value) -> Result<(String, String), String> {
    let answer = json!([member("isDumbAware", "()Z")]);
    let attribute =
        json!({ "name": "dumbAware", "via": "attribute", "type": "boolean", "isRequired": false });
    let point = |name: &str, attributes: &[&Value]| {
        json!({
            "name": name, "isDynamic": true, "declaringPlugin": "com.intellij", "kind": base["kind"],
            "baseType": "demo.Base", "attributes": attributes, "apiStatus": [],
        })
    };
    let model = json!({
        "build": "XX-1",
        "extensionPoints": [point("com.intellij.demo", &[]), point("com.intellij.asked", &[&attribute])],
        "types": [
            base,
            described("demo.Aware", "interface", &["com.intellij.openapi.project.DumbAware"], &json!([])),
            described("com.intellij.openapi.project.DumbAware", "interface", &[], &json!([])),
            described("com.intellij.openapi.project.PossiblyDumbAware", "interface", &[], &answer),
        ],
    });
    let request = json!({ "extension": extension, "id": "demo", "isStrict": true });
    let planned = ExtensionModel::from_json(&model.to_string())
        .and_then(|model| model.plan_extension(&request.to_string()))
        .map_err(|error| error.to_string())?;
    let planned: Value = serde_json::from_str(&planned).unwrap();
    let text = planned["kotlin"]["text"].as_str().unwrap();
    let header = text
        .lines()
        .find(|line| line.starts_with("class "))
        .unwrap();
    Ok((
        header.to_owned(),
        planned["xml"][0].as_str().unwrap().to_owned(),
    ))
}

fn header(base: &Value, implementation: &Value, options: &Value) -> Result<String, String> {
    let extension = json!({ "point": "com.intellij.demo", "implementation": implementation, "options": options });
    plan(base, &extension).map(|(header, _)| header)
}

fn element(options: &Value) -> Result<String, String> {
    let base = described("demo.Base", "interface", &[], &json!([]));
    let extension =
        json!({ "point": "com.intellij.asked", "implementation": {}, "options": options });
    plan(&base, &extension).map(|(_, element)| element)
}

#[test]
fn a_class_is_marked_unless_its_file_needs_an_index() {
    let base = described("demo.Base", "interface", &[], &json!([]));
    let marked = format!("class ExtDemo : demo.Base{MARKED} {{");
    for options in [json!({}), json!({ "needs": [] })] {
        assert_eq!(header(&base, &json!({}), &options).unwrap(), marked);
    }
    assert_eq!(
        header(&base, &json!({}), &json!({ "needs": ["index"] })).unwrap(),
        "class ExtDemo : demo.Base {"
    );
}

#[test]
fn the_marker_stands_between_the_constructor_call_and_the_bounds() {
    let mut base = described(
        "demo.Base",
        "abstractClass",
        &[],
        &json!([member("<init>", "(Ljava/lang/String;)V")]),
    );
    base["signature"] = json!("<T::Ljava/lang/Runnable;:Ljava/io/Closeable;>Ljava/lang/Object;");
    assert_eq!(
        header(&base, &json!({}), &json!({})).unwrap(),
        format!("class ExtDemo<T> : demo.Base<T>(\"\"){MARKED} where T : java.lang.Runnable, T : java.io.Closeable {{")
    );
}

#[test]
fn a_base_type_that_is_marked_cannot_need_an_index() {
    let base = described("demo.Base", "interface", &["demo.Aware"], &json!([]));
    assert_eq!(
        header(&base, &json!({}), &json!({})).unwrap(),
        format!("class ExtDemo : demo.Base{MARKED} {{")
    );
    let error = header(&base, &json!({}), &json!({ "needs": ["index"] })).unwrap_err();
    assert!(
        error.contains("demo.Base is DumbAware") && error.contains("leave needs out"),
        "{error}"
    );
}

#[test]
fn an_extension_that_answers_the_question_itself_decides_the_marker() {
    let base = described(
        "demo.Base",
        "interface",
        &["com.intellij.openapi.project.PossiblyDumbAware"],
        &json!([]),
    );
    let marked = format!("class ExtDemo : demo.Base{MARKED} {{");
    let plain = "class ExtDemo : demo.Base {";
    let cases = [
        (json!({}), marked.as_str()),
        (json!({ "isDumbAware": true }), marked.as_str()),
        (json!({ "isDumbAware": false }), plain),
        (json!({ "isDumbAware": { "$function": true } }), plain),
    ];
    for (implementation, expected) in cases {
        let actual = header(&base, &implementation, &json!({})).unwrap();
        assert_eq!(actual, expected, "{implementation}");
    }
    let twice = json!({ "isDumbAware": false });
    let error = header(&base, &twice, &json!({ "needs": ["index"] })).unwrap_err();
    assert!(error.contains(r#"give needs: ["index"] alone"#), "{error}");
}

#[test]
fn a_handler_the_class_makes_is_marked_as_the_class_is() {
    let adapter = adapter_for("com.intellij.openapi.vcs.checkin.CheckinHandlerFactory").unwrap();
    let handler = "com.avi12.intellijsvelte.shims.curated.NodeCheckinHandler(p0, \"demo\")";
    let marked = adapter.members("demo", Some("demo.Mark")).join("\n");
    assert!(
        marked.ends_with(&format!("= object : {handler}, demo.Mark {{}}")),
        "{marked}"
    );
    let plain = adapter.members("demo", None).join("\n");
    assert!(plain.ends_with(&format!("= {handler}")), "{plain}");
}

#[test]
fn a_need_there_is_no_capability_for_is_refused_by_name() {
    let base = described("demo.Base", "interface", &[], &json!([]));
    let error = header(&base, &json!({}), &json!({ "needs": ["indx"] })).unwrap_err();
    assert!(
        error.contains("`indx`") && error.contains("`index`"),
        "{error}"
    );
}

#[test]
fn the_attribute_of_the_point_says_what_the_class_says() {
    let aware = format!("<asked implementation=\"{REGISTERED}\" dumbAware=\"true\"/>");
    let plain = format!("<asked implementation=\"{REGISTERED}\"/>");
    let given = |is_aware: bool| json!({ "attributes": { "dumbAware": is_aware } });
    assert_eq!(element(&json!({})).unwrap(), aware);
    assert_eq!(element(&given(true)).unwrap(), aware);
    assert_eq!(element(&json!({ "needs": ["index"] })).unwrap(), plain);
    let error = element(&given(false)).unwrap_err();
    assert!(
        error.contains("dumbAware: false contradicts the class"),
        "{error}"
    );
}
