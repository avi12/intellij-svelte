//! `META-INF/plugin.xml`: the identity from the manifest and the lines each entrypoint kind adds,
//! each pointing at the one generic host class for its kind. A part the plugin does not have is not
//! declared.

use indexmap::IndexSet;
use serde::Deserialize;

use crate::manifest::{Lines, RootAttributes, NONE};

/// The identity of the plugin, from the config's `manifest`.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Manifest {
    id: String,
    name: String,
    vendor: Vendor,
    description: String,
    #[serde(default)]
    since_build: Option<String>,
}

/// Who makes the plugin.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct Vendor {
    name: String,
    #[serde(default)]
    url: Option<String>,
    #[serde(default)]
    email: Option<String>,
}

/// The names the host and the build agree on.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Contract {
    platform_module: String,
    /// Modules an IDE may not have, which the plugin loads without.
    optional_modules: Vec<String>,
    optional_descriptor: String,
    surface_opener_class: String,
}

/// The input of [`render_plugin_xml`].
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct Input {
    manifest: Manifest,
    version: String,
    /// The id of the group of the plugin's sticky notifications.
    sticky_group_id: String,
    /// Children of `<extensions defaultExtensionNs="com.intellij">`, already rendered.
    extensions: Vec<String>,
    /// Children of `<actions>`, already rendered.
    actions: Vec<String>,
    /// The IDE plugins and modules the plugin needs, each declared once.
    dependencies: Vec<String>,
    /// The IDE's content modules whose classes the plugin's extend, each declared once.
    #[serde(default)]
    modules: Vec<String>,
    /// Attributes of `<idea-plugin>` itself.
    #[serde(default)]
    root_attributes: RootAttributes,
    /// More children of `<idea-plugin>`, already rendered.
    lines: Vec<String>,
    contract: Contract,
}

/// The text of `META-INF/plugin.xml`.
pub(super) fn render_plugin_xml(input: &Input) -> String {
    let Input {
        manifest,
        contract,
        root_attributes,
        ..
    } = input;
    let mut out = Lines::default();
    out.open(
        "idea-plugin",
        [
            ("url", root_attributes.url.as_deref()),
            (
                "require-restart",
                root_attributes.require_restart.as_deref(),
            ),
        ],
    );
    out.text("id", NONE, &manifest.id);
    out.text("name", NONE, &manifest.name);
    out.text("version", NONE, &input.version);
    let vendor = &manifest.vendor;
    out.text(
        "vendor",
        [
            ("url", vendor.url.as_deref()),
            ("email", vendor.email.as_deref()),
        ],
        &vendor.name,
    );
    out.text("description", NONE, &manifest.description);
    out.empty(
        "idea-version",
        [("since-build", manifest.since_build.as_deref())],
    );
    render_dependencies(&mut out, &input.dependencies, contract);
    render_modules(&mut out, &input.modules);
    out.nest(&input.lines);
    render_extensions(&mut out, input);
    if !input.actions.is_empty() {
        out.open("actions", NONE);
        out.nest(&input.actions);
        out.close("actions");
    }
    out.close("idea-plugin");
    out.into_text()
}

/// The platform, then each other dependency once, in the order first named.
fn render_dependencies(out: &mut Lines, dependencies: &[String], contract: &Contract) {
    out.text("depends", NONE, &contract.platform_module);
    let unique: IndexSet<&String> = dependencies.iter().collect();
    for dependency in unique {
        let is_optional = contract.optional_modules.contains(dependency);
        let config_file = contract.optional_descriptor.as_str();
        out.text(
            "depends",
            [
                ("optional", is_optional.then_some("true")),
                ("config-file", is_optional.then_some(config_file)),
            ],
            dependency,
        );
    }
}

/// The content modules, each once: they have class loaders of their own, which only a module
/// dependency adds to the plugin's.
fn render_modules(out: &mut Lines, modules: &[String]) {
    let unique: IndexSet<&String> = modules.iter().collect();
    if unique.is_empty() {
        return;
    }
    out.open("dependencies", NONE);
    for module in unique {
        out.empty("module", [("name", Some(module.as_str()))]);
    }
    out.close("dependencies");
}

/// The notification groups, what the kinds add, and the development run's surface opener.
fn render_extensions(out: &mut Lines, input: &Input) {
    out.open("extensions", [("defaultExtensionNs", Some("com.intellij"))]);
    let groups = [
        (&input.manifest.id, "BALLOON"),
        (&input.sticky_group_id, "STICKY_BALLOON"),
    ];
    for (id, display_type) in groups {
        out.empty(
            "notificationGroup",
            [
                ("id", Some(id.as_str())),
                ("displayType", Some(display_type)),
            ],
        );
    }
    out.nest(&input.extensions);
    let opener = input.contract.surface_opener_class.as_str();
    out.empty("postStartupActivity", [("implementation", Some(opener))]);
    out.close("extensions");
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn render(dependencies: &[&str], actions: &[&str]) -> String {
        render_with(dependencies, actions, &[])
    }

    fn render_with(dependencies: &[&str], actions: &[&str], modules: &[&str]) -> String {
        let input = serde_json::from_value(json!({
            "manifest": {
                "id": "com.example.todo",
                "name": "Tom & \"Jerry\" <1>",
                "vendor": { "name": "Example", "email": "hi@example.com" },
                "description": "Keeps a list.",
                "sinceBuild": "253"
            },
            "version": "1.2.3",
            "stickyGroupId": "com.example.todo.sticky",
            "extensions": ["<toolWindow id=\"Todo\"/>"],
            "actions": actions,
            "dependencies": dependencies,
            "modules": modules,
            "lines": [],
            "contract": {
                "platformModule": "platform",
                "optionalModules": ["browser"],
                "optionalDescriptor": "optional.xml",
                "surfaceOpenerClass": "Opener"
            }
        }));
        render_plugin_xml(&input.unwrap_or_else(|error| panic!("{error}")))
    }

    #[test]
    fn writes_the_identity_escaped_and_leaves_absent_parts_out() {
        let expected = r#"<idea-plugin>
  <id>com.example.todo</id>
  <name>Tom &amp; &quot;Jerry&quot; &lt;1&gt;</name>
  <version>1.2.3</version>
  <vendor email="hi@example.com">Example</vendor>
  <description>Keeps a list.</description>
  <idea-version since-build="253"/>
  <depends>platform</depends>
  <extensions defaultExtensionNs="com.intellij">
    <notificationGroup id="com.example.todo" displayType="BALLOON"/>
    <notificationGroup id="com.example.todo.sticky" displayType="STICKY_BALLOON"/>
    <toolWindow id="Todo"/>
    <postStartupActivity implementation="Opener"/>
  </extensions>
</idea-plugin>
"#;
        assert_eq!(render(&[], &[]), expected);
    }

    #[test]
    fn declares_each_dependency_once_and_an_optional_module_as_optional() {
        let xml = render(&["java", "browser", "java"], &["<action id=\"a\"/>"]);
        assert_eq!(xml.matches("<depends>java</depends>").count(), 1);
        assert!(xml
            .contains(r#"<depends optional="true" config-file="optional.xml">browser</depends>"#));
        assert!(xml.contains("  <actions>\n    <action id=\"a\"/>\n  </actions>\n"));
    }

    #[test]
    fn a_content_module_is_a_module_dependency_declared_once() {
        let xml = render_with(&[], &[], &["intellij.platform.a", "intellij.platform.a"]);
        assert!(xml.contains(
            "  <depends>platform</depends>\n  <dependencies>\n    <module name=\"intellij.platform.a\"/>\n  </dependencies>\n"
        ), "{xml}");
    }
}
