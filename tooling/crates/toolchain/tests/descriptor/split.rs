//! What the jar keeps of a descriptor, and what the host registers.

use serde_json::{json, Value};

use crate::support::{each, points, split, split_with, OPENER};

fn full() -> String {
    format!(
        r#"<idea-plugin url="https://example.com">
  <id>com.example</id>
  <description>&lt;p&gt;Two
lines&lt;/p&gt;</description>
  <depends>com.intellij.modules.platform</depends>
  <extensions defaultExtensionNs="com.intellij">
    <toolWindow id="Hello" anchor="right" factoryClass="x.HostToolWindowFactory"/>
    <themeProvider id="Dark" path="/themes/dark.theme.json"/>
    <lang.parserDefinition language="Foo" implementationClass="x.FooParser"/>
    <postStartupActivity implementation="{OPENER}"/>
  </extensions>
  <extensions>
    <com.intellij.fileType name="Foo" extensions="foo"/>
  </extensions>
  <applicationListeners>
    <listener topic="x.Listener" class="x.ListenerImpl"/>
  </applicationListeners>
  <actions>
    <action id="Greet" class="x.HostAction" text="Greet &gt; all">
      <add-to-group group-id="ToolsMenu" anchor="last"/>
    </action>
  </actions>
</idea-plugin>
"#
    )
}

fn split_full() -> Value {
    let topics = json!({ "x.Listener": { "topicClass": "x.Listener", "topicField": "TOPIC" } });
    split_with(
        &full(),
        &json!({ "points": points(), "topics": topics }),
        false,
    )
}

#[test]
fn the_jar_keeps_identity_themes_static_points_and_the_dev_opener() {
    assert_eq!(
        split_full()["pluginXml"],
        format!(
            r#"<idea-plugin url="https://example.com">
  <id>com.example</id>
  <description>&lt;p&gt;Two
lines&lt;/p&gt;</description>
  <depends>com.intellij.modules.platform</depends>
  <extensions defaultExtensionNs="com.intellij">
    <themeProvider id="Dark" path="/themes/dark.theme.json"/>
    <lang.parserDefinition language="Foo" implementationClass="x.FooParser"/>
    <postStartupActivity implementation="{OPENER}"/>
  </extensions>
</idea-plugin>
"#
        )
    );
}

#[test]
fn every_element_the_host_registers_is_listed_with_its_point_and_bean() {
    let split = split_full();
    let owned: Vec<&Value> = split["contributions"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|one| one["isStatic"] == false)
        .collect();
    let listed: Vec<Value> = owned
        .iter()
        .map(|one| json!([one["kind"], one["point"], one["beanClass"]]))
        .collect();
    assert_eq!(
        json!(listed),
        json!([
            [
                "extension",
                "com.intellij.toolWindow",
                "com.intellij.openapi.wm.ToolWindowEP"
            ],
            [
                "extension",
                "com.intellij.fileType",
                "com.intellij.openapi.fileTypes.impl.FileTypeBean"
            ],
            ["applicationListener", null, null],
            ["action", null, null]
        ])
    );
    assert_eq!(
        owned.last().unwrap()["xml"],
        "<action id=\"Greet\" class=\"x.HostAction\" text=\"Greet &gt; all\">\n      \
         <add-to-group group-id=\"ToolsMenu\" anchor=\"last\"/>\n    </action>"
    );
}

#[test]
fn the_static_extensions_are_listed_too() {
    let split = split_full();
    let names: Vec<&Value> = split["contributions"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|one| one["isStatic"] == true)
        .map(|one| &one["point"])
        .collect();
    assert_eq!(
        json!(names),
        json!([
            "com.intellij.themeProvider",
            "com.intellij.lang.parserDefinition",
            "com.intellij.postStartupActivity"
        ])
    );
}

#[test]
fn an_extension_of_an_unknown_point_stays_in_the_jar() {
    let unknown = split(
        "<idea-plugin>\n  <extensions defaultExtensionNs=\"com.other\">\n    \
         <thing id=\"a\"/>\n  </extensions>\n</idea-plugin>\n",
    );
    assert!(unknown["pluginXml"]
        .as_str()
        .unwrap()
        .contains("<thing id=\"a\"/>"));
    assert_eq!(each(&unknown, "isStatic"), [json!(true)]);
}

#[test]
fn the_contributions_of_an_optional_descriptor_are_marked() {
    let optional = split_with(
        "<idea-plugin>\n  <extensions defaultExtensionNs=\"com.intellij\">\n    \
         <toolWindow id=\"Css\" anchor=\"left\" factoryClass=\"x.F\"/>\n  </extensions>\n\
         </idea-plugin>\n",
        &json!({ "points": points(), "topics": {} }),
        true,
    );
    assert_eq!(each(&optional, "isOptional"), [json!(true)]);
    assert!(!optional["pluginXml"]
        .as_str()
        .unwrap()
        .contains("toolWindow"));
}

#[test]
fn the_plugins_own_points_stay_in_the_jar_and_come_first() {
    let own = split(
        r#"<idea-plugin>
  <id>a.b</id>
  <extensions defaultExtensionNs="a.b">
    <probe implementation="x.Y"/>
  </extensions>
  <extensionPoints>
    <extensionPoint name="probe" interface="java.lang.Runnable" dynamic="true"/>
  </extensionPoints>
</idea-plugin>"#,
    );
    assert!(own["pluginXml"]
        .as_str()
        .unwrap()
        .contains("<extensionPoint name=\"probe\""));
    assert_eq!(
        each(&own, "kind"),
        [json!("extensionPoint"), json!("extension")]
    );
    assert_eq!(each(&own, "isStatic"), [json!(true), json!(false)]);
}
