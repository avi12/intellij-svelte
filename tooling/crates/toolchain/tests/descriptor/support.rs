//! What the tests share: the host's names, points of the IDE, and calls of the entry functions.

use serde_json::{json, Value};
use toolchain::descriptor::{
    development_descriptor_json, split_for_development_json, with_optional_dependencies_json,
};

pub(crate) const OPTIONAL: &str = "intellij-svelte-optional.xml";
pub(crate) const OPENER: &str = "com.example.host.surface.DevSurfaceOpener";
pub(crate) const USER_CLASS_PATH: &str = "user/classpath.txt";

pub(crate) fn contract() -> Value {
    json!({
        "optionalDescriptor": OPTIONAL,
        "optionalModules": [
            "com.intellij.modules.vcs",
            "com.intellij.modules.jcef",
            "com.intellij.platform.testRunner"
        ],
        "platformPlugin": "com.intellij",
        "surfaceOpenerClass": OPENER,
        "userClassPathFile": USER_CLASS_PATH
    })
}

pub(crate) fn point(name: &str, is_dynamic: bool, bean_class: Option<&str>) -> Value {
    json!({
        "name": name,
        "area": "application",
        "isDynamic": is_dynamic,
        "declaringPlugin": "com.intellij",
        "beanClass": bean_class
    })
}

/// The points of the platform the tests extend, by name.
pub(crate) fn points() -> Value {
    let described = [
        point(
            "com.intellij.toolWindow",
            true,
            Some("com.intellij.openapi.wm.ToolWindowEP"),
        ),
        point(
            "com.intellij.themeProvider",
            true,
            Some("com.intellij.ide.ui.UIThemeProvider"),
        ),
        point("com.intellij.postStartupActivity", true, None),
        point(
            "com.intellij.fileType",
            true,
            Some("com.intellij.openapi.fileTypes.impl.FileTypeBean"),
        ),
        point(
            "com.intellij.lang.parserDefinition",
            false,
            Some("com.intellij.lang.LanguageExtensionPoint"),
        ),
    ];
    described
        .into_iter()
        .map(|one| (one["name"].as_str().unwrap().to_owned(), one))
        .collect::<serde_json::Map<_, _>>()
        .into()
}

pub(crate) fn answered(output: &str) -> Value {
    serde_json::from_str(output).unwrap()
}

pub(crate) fn split_with(plugin_xml: &str, facts: &Value, is_optional: bool) -> Value {
    let input = json!({
        "pluginXml": plugin_xml,
        "facts": facts,
        "isOptional": is_optional,
        "contract": contract()
    });
    answered(&split_for_development_json(&input.to_string()).unwrap())
}

pub(crate) fn split(plugin_xml: &str) -> Value {
    split_with(
        plugin_xml,
        &json!({ "points": points(), "topics": {} }),
        false,
    )
}

/// One field of every contribution, `null` where one leaves it out.
pub(crate) fn each(split: &Value, field: &str) -> Vec<Value> {
    split["contributions"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| one[field].clone())
        .collect()
}

pub(crate) fn with_optional_dependencies(plugin_xml: &str, plugins: &[&str]) -> String {
    let input = json!({ "pluginXml": plugin_xml, "plugins": plugins, "contract": contract() });
    let output = with_optional_dependencies_json(&input.to_string()).unwrap();
    serde_json::from_str(&output).unwrap()
}

/// A development run of a descriptor alone, with what `extra` sets on top.
pub(crate) fn development(plugin_xml: &str, extra: Value) -> Value {
    let mut input = json!({
        "pluginXml": plugin_xml,
        "declaredFiles": [],
        "entrypointFiles": [],
        "pointDescriptors": [],
        "points": [],
        "topics": [],
        "contract": contract()
    });
    let Value::Object(extra) = extra else {
        panic!("extra is an object");
    };
    input.as_object_mut().unwrap().extend(extra);
    answered(&development_descriptor_json(&input.to_string()).unwrap())
}

/// The file the host reads its contributions from.
pub(crate) fn contributions_file(development: &Value) -> Value {
    answered(development["contributionsText"].as_str().unwrap())
}
