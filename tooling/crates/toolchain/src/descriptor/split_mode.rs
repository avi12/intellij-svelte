//! What `splitMode` adds to a plugin for remote development: three content modules built by
//! `host/src/split`, one for each side and one they share, and the extension points through which
//! they meet the host without seeing its classes.

use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};
use crate::manifest::{Lines, PlannedFile, NONE};

const SPLIT_FOLDER: &str = "src/split";
const ROOT_CLOSE: &str = "</idea-plugin>";
/// `fleet.rpc` and the serialization library come with `intellij.platform.rpc`: both are internal
/// modules, which the verifier lets no plugin name.
const SHARED_MODULES: [&str; 2] = [
    "intellij.platform.rpc",
    "intellij.libraries.kotlinx.coroutines.core",
];
const BIFUNCTION: &str = "java.util.function.BiFunction";

/// A content module of a split plugin.
#[derive(Debug, Clone, Copy)]
enum Side {
    Shared,
    Backend,
    Frontend,
}

impl Side {
    const ALL: [Self; 3] = [Self::Shared, Self::Backend, Self::Frontend];

    fn name(self) -> &'static str {
        match self {
            Self::Shared => "shared",
            Self::Backend => "backend",
            Self::Frontend => "frontend",
        }
    }
}

/// The input of [`split_mode`].
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct Input {
    plugin_id: String,
    /// The descriptor the jar gets.
    plugin_xml: String,
    host_package: String,
}

impl Input {
    fn module(&self, side: Side) -> String {
        format!("{}.{}", self.plugin_id, side.name())
    }

    fn host_class(&self, name: &str) -> String {
        format!("{}.{name}", self.host_package)
    }
}

/// The keys of `intellij-svelte.properties` split mode adds.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct Properties {
    /// Tells the host it is split, with the plugin's id (`SplitModules.kt`).
    split_mode: String,
}

/// A split plugin: its descriptor, and the files and host properties that go with it.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Split {
    plugin_xml: String,
    files: Vec<PlannedFile>,
    properties: Properties,
}

/// `<extensions defaultExtensionNs="namespace">` with the one extension.
fn render_extension(out: &mut Lines, namespace: &str, name: &str, implementation: &str) {
    out.open("extensions", [("defaultExtensionNs", Some(namespace))]);
    out.empty(name, [("implementation", Some(implementation))]);
    out.close("extensions");
}

/// The content modules, the points they meet the host through, and the host's end of the first.
fn additions(input: &Input) -> Vec<String> {
    let mut out = Lines::default();
    out.open("content", NONE);
    for side in Side::ALL {
        out.empty("module", [("name", Some(input.module(side).as_str()))]);
    }
    out.close("content");
    out.open("extensionPoints", NONE);
    let points = [
        ("splitServer", BIFUNCTION),
        ("splitClient", BIFUNCTION),
        ("splitBackend", "java.lang.Runnable"),
    ];
    for (name, interface) in points {
        out.empty(
            "extensionPoint",
            [
                ("name", Some(name)),
                ("interface", Some(interface)),
                ("dynamic", Some("true")),
            ],
        );
    }
    out.close("extensionPoints");
    let server = input.host_class("split.HostSplitServer");
    render_extension(&mut out, &input.plugin_id, "splitServer", &server);
    out.into_lines()
}

/// The descriptor of one side's module.
fn descriptor(input: &Input, side: Side) -> String {
    let shared = input.module(Side::Shared);
    let own_modules: &[&str] = match side {
        Side::Shared => &[],
        Side::Backend => &[
            &shared,
            "intellij.platform.backend",
            "intellij.platform.kernel.backend",
            "intellij.platform.rpc.backend",
        ],
        Side::Frontend => &[&shared, "intellij.platform.frontend"],
    };
    let mut out = Lines::default();
    out.open("idea-plugin", NONE);
    out.open("dependencies", NONE);
    for module in SHARED_MODULES.iter().chain(own_modules) {
        out.empty("module", [("name", Some(*module))]);
    }
    out.close("dependencies");
    match side {
        Side::Shared => {}
        Side::Backend => {
            let provider = input.host_class("split.backend.WireApiProvider");
            let point = "platform.rpc.backend.remoteApiProvider";
            render_extension(&mut out, "com.intellij", point, &provider);
            let marker = input.host_class("split.backend.BackendMarker");
            render_extension(&mut out, &input.plugin_id, "splitBackend", &marker);
        }
        Side::Frontend => {
            let client = input.host_class("split.frontend.FrontendClient");
            render_extension(&mut out, &input.plugin_id, "splitClient", &client);
        }
    }
    out.close("idea-plugin");
    out.into_text()
}

/// The generated source that tells the shared module which plugin it is part of.
fn plugin_ids(input: &Input) -> PlannedFile {
    let package = &input.host_package;
    let folder = package.replace('.', "/");
    PlannedFile::Text {
        to: format!("{SPLIT_FOLDER}/shared/kotlin/{folder}/split/SplitIds.kt"),
        text: format!(
            "package {package}.split\n\nconst val PLUGIN_ID = \"{}\"\n",
            input.plugin_id
        ),
    }
}

/// Adds split mode to a descriptor, and says which files and host properties go with it.
pub(super) fn split_mode(input: Input) -> Result<Split> {
    let Some(close) = input.plugin_xml.rfind(ROOT_CLOSE) else {
        return Err(Error::Build(format!(
            "plugin.xml has no {ROOT_CLOSE} to add split mode before"
        )));
    };
    let (body, end) = input.plugin_xml.split_at(close);
    let lines = additions(&input);
    let added: String = lines
        .iter()
        .flat_map(|line| {
            [
                "  ", line, "
",
            ]
        })
        .collect();
    let plugin_xml = [body, &added, end].concat();
    let descriptors = Side::ALL.map(|side| PlannedFile::Text {
        to: format!("{SPLIT_FOLDER}/descriptors/{}.xml", input.module(side)),
        text: descriptor(&input, side),
    });
    let files = std::iter::once(plugin_ids(&input))
        .chain(descriptors)
        .collect();
    Ok(Split {
        plugin_xml,
        files,
        properties: Properties {
            split_mode: input.plugin_id,
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn adds_the_three_modules_their_points_and_descriptors() -> Result<()> {
        let split = split_mode(Input {
            plugin_id: "com.example.todo".to_owned(),
            plugin_xml: "<idea-plugin>\n  <id>com.example.todo</id>\n</idea-plugin>\n".to_owned(),
            host_package: "com.example.host".to_owned(),
        })?;
        assert!(split
            .plugin_xml
            .contains(r#"<module name="com.example.todo.frontend"/>"#));
        assert!(split
            .plugin_xml
            .contains(r#"<extensionPoint name="splitClient""#));
        assert!(split.plugin_xml.ends_with("</idea-plugin>\n"));
        assert_eq!(split.properties.split_mode, "com.example.todo");
        let paths: Vec<&str> = split
            .files
            .iter()
            .map(|file| match file {
                PlannedFile::Text { to, .. } | PlannedFile::Copy { to, .. } => to.as_str(),
            })
            .collect();
        assert_eq!(
            paths,
            [
                "src/split/shared/kotlin/com/example/host/split/SplitIds.kt",
                "src/split/descriptors/com.example.todo.shared.xml",
                "src/split/descriptors/com.example.todo.backend.xml",
                "src/split/descriptors/com.example.todo.frontend.xml",
            ]
        );
        Ok(())
    }
}
