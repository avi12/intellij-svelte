//! What a development run writes: the jar's dependencies, the identity and links, and the elements
//! of the plugin's own Java code.

use serde_json::json;

use crate::support::{
    contributions_file, development, with_optional_dependencies, OPTIONAL, USER_CLASS_PATH,
};

fn optional(id: &str) -> String {
    format!("  <depends optional=\"true\" config-file=\"{OPTIONAL}\">{id}</depends>\n")
}

#[test]
fn the_jar_depends_optionally_on_each_plugin_with_points_but_not_the_platform() {
    let plugin_xml = with_optional_dependencies(
        "<idea-plugin>\n  <depends>JavaScript</depends>\n</idea-plugin>\n",
        &[
            "com.intellij",
            "JavaScript",
            "intellij.javascript.eslint",
            "com.intellij.css",
            "com.intellij.css",
        ],
    );
    let added: String = [
        "com.intellij.css",
        "com.intellij.modules.jcef",
        "com.intellij.modules.vcs",
        "com.intellij.platform.testRunner",
        "intellij.javascript.eslint",
    ]
    .map(optional)
    .concat();
    assert_eq!(
        plugin_xml,
        format!("<idea-plugin>\n  <depends>JavaScript</depends>\n{added}</idea-plugin>\n")
    );
}

#[test]
fn the_descriptor_is_the_same_with_and_without_a_check_in_handlers_dependency() {
    let without = with_optional_dependencies("<idea-plugin>\n  <id>a</id>\n</idea-plugin>\n", &[]);
    let needed = with_optional_dependencies(
        "<idea-plugin>\n  <id>a</id>\n  <depends>com.intellij.modules.vcs</depends>\n\
         </idea-plugin>\n",
        &[],
    );
    assert_eq!(without, needed);
    assert!(without.contains(&optional("com.intellij.modules.vcs")));
}

#[test]
fn a_development_descriptor_has_no_product_descriptor() {
    let sold = "<idea-plugin>\n  <product-descriptor code=\"PX\" release-date=\"20260101\" \
                release-version=\"1\"/>\n</idea-plugin>\n";
    assert!(!with_optional_dependencies(sold, &[]).contains("product-descriptor"));
}

#[test]
fn the_host_reads_the_name_and_version_the_descriptor_declares() {
    let run = development(
        "<idea-plugin><name>Tidy &amp; Co</name><version> 1.2 </version></idea-plugin>",
        json!({}),
    );
    assert_eq!(
        contributions_file(&run)["identity"],
        json!({ "name": "Tidy & Co", "version": "1.2" })
    );
    let bare = development("<idea-plugin/>", json!({}));
    assert_eq!(contributions_file(&bare)["identity"], json!({}));
}

#[test]
fn the_host_links_what_the_jars_descriptor_depends_on_each_once() {
    let run = development(
        r#"<idea-plugin>
  <depends>com.intellij</depends>
  <depends>JavaScript</depends>
  <depends optional="true" config-file="x.xml">org.intellij.plugins.hcl</depends>
  <depends>JavaScript</depends>
</idea-plugin>"#,
        json!({}),
    );
    assert_eq!(
        contributions_file(&run)["links"],
        json!([
            "JavaScript",
            "org.intellij.plugins.hcl",
            "com.intellij.modules.jcef",
            "com.intellij.modules.vcs",
            "com.intellij.platform.testRunner"
        ])
    );
}

#[test]
fn the_elements_of_java_code_are_registered_again_when_the_code_changes() {
    let host = tempfile::tempdir().unwrap();
    let user_code = json!({
        "elements": ["<actions><action id=\"a\" class=\"a.B\"/></actions>"],
        "pluginId": "com.acme",
        "hostDirectory": host.path(),
        "dependencies": []
    });
    let register = || {
        let run = development("<idea-plugin/>", json!({ "userCode": user_code }));
        contributions_file(&run)["contributions"][0].clone()
    };
    let first = register();
    let list = host.path().join(USER_CLASS_PATH);
    std::fs::create_dir_all(list.parent().unwrap()).unwrap();
    std::fs::write(list, "jars/new/user-code.jar\n").unwrap();
    let second = register();
    assert_eq!(first["isStatic"], false);
    assert_ne!(first["userStamp"], second["userStamp"]);
}

#[test]
fn a_plugin_the_java_code_needs_is_optional_in_the_jar() {
    let run = development(
        "<idea-plugin>\n  <depends>Pythonid</depends>\n</idea-plugin>\n",
        json!({ "userCode": {
            "elements": [],
            "pluginId": "com.acme",
            "hostDirectory": "",
            "dependencies": ["Pythonid"]
        } }),
    );
    assert!(run["pluginXml"]
        .as_str()
        .unwrap()
        .contains(&optional("Pythonid")));
}
