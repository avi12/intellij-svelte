//! What only Kotlin's declarations say, proven on a model of one type per case.

mod awareness;

use serde_json::{json, Value};

use crate::extensions::ExtensionModel;

const STRING: &str = "kotlin.String";

fn kotlin(class: &str) -> Value {
    json!({ "class": class })
}

fn member(name: &str, descriptor: &str, declared: &Value) -> Value {
    json!({
        "name": name, "jvmDescriptor": descriptor, "parameters": [], "isStatic": false,
        "isAbstract": true, "isSuspend": false, "apiStatus": [], "kotlin": declared,
    })
}

fn declared(kind: &str, name: &str, parameters: &Value, result: &Value) -> Value {
    json!({
        "kind": kind, "name": name, "isMutable": kind != "function", "typeParameters": [],
        "parameters": parameters, "result": result,
    })
}

fn plan(base: &str, members: &Value, classes: &Value, given: &[&str]) -> Result<String, String> {
    let types = json!([
        { "name": base, "kind": "interface", "superTypes": [], "apiStatus": [], "members": members },
    ]);
    let model = json!({
        "build": "XX-1",
        "extensionPoints": [{
            "name": "com.intellij.demo", "isDynamic": true, "declaringPlugin": "com.intellij",
            "kind": "interface", "baseType": base, "attributes": [], "apiStatus": [],
        }],
        "types": types,
        "classes": classes,
    });
    let implementation: serde_json::Map<String, Value> = given
        .iter()
        .map(|name| ((*name).to_owned(), json!({ "$function": true })))
        .collect();
    let request = json!({
        "extension": { "point": "com.intellij.demo", "implementation": implementation },
        "id": "demo",
        "isStrict": true,
    });
    let planned = ExtensionModel::from_json(&model.to_string())
        .map_err(|error| error.to_string())?
        .plan_extension(&request.to_string())
        .map_err(|error| error.to_string())?;
    let planned: Value = serde_json::from_str(&planned).map_err(|error| error.to_string())?;
    Ok(planned["kotlin"]["text"]
        .as_str()
        .unwrap_or_default()
        .to_owned())
}

#[test]
fn a_var_property_is_overridden_with_both_accessors() {
    let members = json!([
        member(
            "isOn",
            "()Z",
            &declared("getter", "isOn", &json!([]), &kotlin("kotlin.Boolean"))
        ),
        member(
            "setOn",
            "(Z)V",
            &declared(
                "setter",
                "isOn",
                &json!([kotlin("kotlin.Boolean")]),
                &kotlin("kotlin.Unit")
            )
        ),
    ]);
    let text = plan("demo.Toggle", &members, &json!({}), &["isOn", "setOn"]).unwrap();
    assert!(
        text.contains("override var isOn: kotlin.Boolean\n    get() = "),
        "{text}"
    );
    assert!(
        text.contains("set(value) {\n      ExtensionCall.tell(\"demo\", \"setOn\""),
        "{text}"
    );
}

#[test]
fn a_value_class_is_unwrapped_going_out_and_constructed_coming_back() {
    let function = declared(
        "function",
        "rename",
        &json!([kotlin("demo.Id")]),
        &kotlin("demo.Id"),
    );
    let members = json!([member(
        "rename-Ab1",
        "(Ljava/lang/String;)Ljava/lang/String;",
        &function
    )]);
    let classes = json!({ "demo.Id": { "arity": 0, "value": { "property": "text", "isConstructible": true } } });
    let text = plan("demo.Renamer", &members, &classes, &["rename"]).unwrap();
    assert!(
        text.contains("override fun rename(p0: demo.Id): demo.Id ="),
        "{text}"
    );
    assert!(text.contains("listOf<Any?>(p0.text)"), "{text}");
    assert!(
        text.contains("?.let { demo.Id(it) } ?: ExtensionCall.unanswered()"),
        "{text}"
    );
}

#[test]
fn an_extension_function_passes_its_receiver_and_a_generic_one_declares_its_parameter() {
    let mut function = declared(
        "function",
        "pick",
        &json!([{ "variable": "T" }]),
        &json!({ "variable": "T" }),
    );
    function["receiver"] = kotlin(STRING);
    function["typeParameters"] =
        json!([{ "name": "T", "bounds": [{ "class": "kotlin.Any", "isNullable": true }] }]);
    let mut method = member(
        "pick",
        "(Ljava/lang/String;Ljava/lang/Object;)Ljava/lang/Object;",
        &function,
    );
    method["signature"] = json!("<T:Ljava/lang/Object;>(Ljava/lang/String;TT;)TT;");
    let text = plan("demo.Picker", &json!([method]), &json!({}), &["pick"]).unwrap();
    assert!(
        text.contains("override fun <T : kotlin.Any?> kotlin.String.pick(p1: T): T ="),
        "{text}"
    );
    assert!(text.contains("listOf<Any?>(this@pick, p1)"), "{text}");
}

#[test]
fn a_suspend_function_type_is_written_as_kotlin_declares_it() {
    let suspending = json!({
        "class": "kotlin.Function1", "isSuspend": true, "isNullable": true,
        "arguments": [
            { "type": { "class": "kotlin.coroutines.Continuation", "arguments": [{ "type": kotlin("kotlin.Unit") }] } },
            { "type": { "class": "kotlin.Any", "isNullable": true } },
        ],
    });
    let function = declared("function", "reset", &json!([]), &suspending);
    let members = json!([member(
        "reset",
        "()Lkotlin/jvm/functions/Function1;",
        &function
    )]);
    let text = plan("demo.Resetter", &members, &json!({}), &["reset"]).unwrap();
    assert!(text.contains("(suspend () -> kotlin.Unit)?"), "{text}");
}

#[test]
fn a_kotlin_internal_base_needs_the_config_to_allow_it() {
    let classes = json!({ "demo.Hidden": { "arity": 0, "isInternal": true } });
    let error = plan("demo.Hidden", &json!([]), &classes, &[]).unwrap_err();
    assert!(error.contains("demo.Hidden is Kotlin internal"), "{error}");
}
