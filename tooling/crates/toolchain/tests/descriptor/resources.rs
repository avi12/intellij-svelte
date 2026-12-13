//! Which resources a contribution reads, and their stamps.

use serde_json::{json, Value};
use toolchain::descriptor::resource_digests_json;

use crate::support::{answered, each, point, points, split_with};

/// The resources an element with this attribute value is stamped with.
fn named(value: &str) -> Value {
    let resources = json!({
        "keymaps/Toy.xml": "1",
        "liveTemplates/Toy.xml": "2",
        "messages/Toy.properties": "3",
        "messages/Toy_pt_BR.properties": "4",
        "messages/ToyExtra.properties": "5"
    });
    let split = split_with(
        &format!(
            "<idea-plugin>\n  <extensions defaultExtensionNs=\"com.intellij\">\n    \
             <fileType path=\"{value}\"/>\n  </extensions>\n</idea-plugin>"
        ),
        &json!({ "points": points(), "topics": {}, "resources": resources }),
        false,
    );
    split["contributions"][0]["resources"].clone()
}

#[test]
fn a_path_names_its_file_with_or_without_the_slash_and_extension() {
    assert_eq!(
        named("/liveTemplates/Toy.xml"),
        json!(["liveTemplates/Toy.xml"])
    );
    assert_eq!(named("liveTemplates/Toy"), json!(["liveTemplates/Toy.xml"]));
}

#[test]
fn a_bare_file_name_names_it_in_any_folder() {
    assert_eq!(
        named("Toy.xml"),
        json!(["keymaps/Toy.xml", "liveTemplates/Toy.xml"])
    );
}

#[test]
fn a_bundle_names_every_language_of_it_and_nothing_that_only_starts_the_same() {
    assert_eq!(
        named("messages.Toy"),
        json!(["messages/Toy_pt_BR.properties", "messages/Toy.properties"])
    );
}

#[test]
fn a_value_that_names_no_file_names_nothing() {
    assert_eq!(named("Toy"), Value::Null);
    assert_eq!(named(""), Value::Null);
}

#[test]
fn the_digests_leave_out_descriptors_and_other_files_and_follow_the_content() {
    let digests = |text: &str| {
        let files = json!([
            { "to": "src/main/resources/liveTemplates/Toy.xml", "text": text },
            { "to": "src/main/resources/META-INF/extra.xml", "text": text },
            { "to": "app/server.js", "text": text }
        ]);
        answered(&resource_digests_json(&json!({ "files": files }).to_string()).unwrap())
    };
    // The SHA-1 of "a"
    assert_eq!(
        digests("a"),
        json!({ "liveTemplates/Toy.xml": "86f7e437faa5a7fce15d1ddcb9eaeaea377667b8" })
    );
    assert_ne!(digests("a"), digests("b"));
}

#[test]
fn a_copied_folder_is_digested_file_by_file() {
    let folder = tempfile::tempdir().unwrap();
    std::fs::create_dir(folder.path().join("inner")).unwrap();
    std::fs::write(folder.path().join("inner/a.txt"), "a").unwrap();
    let files = json!([{ "to": "src/main/resources/copied", "from": folder.path() }]);
    let digests = answered(&resource_digests_json(&json!({ "files": files }).to_string()).unwrap());
    assert_eq!(
        digests,
        json!({ "copied/inner/a.txt": "86f7e437faa5a7fce15d1ddcb9eaeaea377667b8" })
    );
}

#[test]
fn an_extension_the_host_registers_carries_a_stamp_of_the_resources_it_names() {
    let split = split_with(
        r#"<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
    <fileType name="Toy" path="/types/Toy.xml"/>
    <themeProvider path="/types/Toy.xml"/>
    <lang.parserDefinition path="/types/Toy.xml"/>
  </extensions>
</idea-plugin>"#,
        &json!({ "points": points(), "topics": {}, "resources": { "types/Toy.xml": "digest" } }),
        false,
    );
    // A theme is the jar's at start and is still stamped; a point that cannot change is left to it
    assert_eq!(
        each(&split, "resourceStamp"),
        [json!("digest"), json!("digest"), Value::Null]
    );
}

#[test]
fn an_extension_that_gives_a_key_and_no_bundle_is_stamped_with_the_plugins_own() {
    let resources = json!({
        "messages/Toy.properties": "toy",
        "messages/Toy_fr.properties": "toy-fr",
        "messages/Other.properties": "other"
    });
    let split = split_with(
        r#"<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
    <fileType name="Toy" key="toy.name"/>
    <fileType name="Other" key="other.name" bundle="messages.Other"/>
    <fileType name="Plain"/>
    <fileType name="Described" descriptionKey="toy.description"/>
    <fileType name="Elsewhere" titleKey="toy.title" titleBundle="messages.Other"/>
  </extensions>
</idea-plugin>"#,
        &json!({
            "points": points(),
            "topics": {},
            "resources": resources,
            "pluginBundle": "messages.Toy"
        }),
        false,
    );
    assert_eq!(
        json!(each(&split, "resourceStamp")),
        json!(["toy-fr toy", "other", null, "toy-fr toy", "other"])
    );
}

#[test]
fn an_edit_of_what_an_open_surface_reads_does_not_register_it_again() {
    let split = split_with(
        r#"<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
    <toolWindow id="Toy" icon="/icons/toy.svg"/>
    <applicationConfigurable id="toy" key="toy.title"/>
    <projectConfigurable id="toy.project" key="toy.title"/>
    <fileType name="Toy" icon="/icons/toy.svg"/>
  </extensions>
</idea-plugin>"#,
        &json!({
            "points": points(),
            "topics": {},
            "resources": { "icons/toy.svg": "digest", "messages/Toy.properties": "toy" },
            "pluginBundle": "messages.Toy"
        }),
        false,
    );
    assert_eq!(
        each(&split, "resourceStamp"),
        [Value::Null, Value::Null, Value::Null, json!("digest")]
    );
}

#[test]
fn a_web_types_file_the_plugin_ships_stamps_its_point_so_an_edit_registers_it_again() {
    let web_types = point(
        "com.intellij.polySymbols.webTypes",
        true,
        Some("com.intellij.polySymbols.webTypes.impl.WebTypesDefinitionsEP"),
    );
    let points = json!({ "com.intellij.polySymbols.webTypes": web_types });
    let stamp = |digest: &str| {
        let split = split_with(
            r#"<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
    <polySymbols.webTypes source="/web-types/toy.web-types.json" enableByDefault="true"/>
  </extensions>
</idea-plugin>"#,
            &json!({
                "points": points,
                "topics": {},
                "resources": { "web-types/toy.web-types.json": digest }
            }),
            false,
        );
        each(&split, "resourceStamp")
    };
    // The platform drops what it loaded when the point's extensions change, so a new stamp is enough
    assert_eq!(stamp("one"), [json!("one")]);
    assert_ne!(stamp("one"), stamp("two"));
}
