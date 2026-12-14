//! The host project written from the Kotlin host this repository ships: a package per plugin, a
//! regeneration that writes only what changed, and the protocol pair.

use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

use serde_json::json;
use toolchain::host_project::{assert_protocol_pair, namespace_host_json, write_host_project_json};

const HOST_PACKAGE: &str = "com.avi12.intellijsvelte";
const MESSAGE_TYPE: &str = "src/main/kotlin/com/avi12/intellijsvelte/wire/MessageType.kt";

#[cfg(test)]
fn template() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../host")
}

#[cfg(test)]
fn protocol_version() -> u32 {
    let text = fs::read_to_string(template().join(MESSAGE_TYPE)).unwrap();
    let (_, rest) = text
        .split_once("val PROTOCOL_VERSION: Int get() = ")
        .unwrap();
    rest.split_whitespace().next().unwrap().parse().unwrap()
}

#[cfg(test)]
fn files_under(folder: &Path) -> Vec<PathBuf> {
    let mut found = Vec::new();
    for entry in fs::read_dir(folder).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            found.extend(files_under(&path));
        } else {
            found.push(path);
        }
    }
    found.sort();
    found
}

/// Writes a plugin's host and returns the text of every file of its main sources.
#[cfg(test)]
fn write_host(folder: &Path, plugin_id: &str) -> Vec<String> {
    let host_directory = folder.join(plugin_id);
    let service = format!("{HOST_PACKAGE}.process.HostService");
    let project = json!({
        "template": template(),
        "hostDirectory": host_directory,
        "pluginId": plugin_id,
        "pluginXml": format!(
            "<idea-plugin><projectService serviceImplementation=\"{service}\"/></idea-plugin>"
        ),
        "properties": {},
        "root": folder,
        "files": {},
        "contract": {
            "hostPackage": HOST_PACKAGE,
            "userCodeFolder": "src/user",
            "pluginXmlFile": "META-INF/plugin.xml",
            "hostPropertiesFile": "intellij-svelte.properties",
            "protocolVersion": protocol_version()
        }
    });
    write_host_project_json(&project.to_string()).unwrap();
    let namespace = json!({
        "hostDirectory": host_directory,
        "pluginId": plugin_id,
        "hostPackage": HOST_PACKAGE,
        "userCodeFolder": "src/user"
    });
    namespace_host_json(&namespace.to_string()).unwrap();
    files_under(&host_directory.join("src/main"))
        .iter()
        .map(|file| String::from_utf8_lossy(&fs::read(file).unwrap()).into_owned())
        .collect()
}

/// The full names of the classes the platform could be asked for.
#[cfg(test)]
fn class_names(texts: &[String]) -> HashSet<String> {
    let word = |text: &str| {
        text.chars()
            .take_while(|next| next.is_alphanumeric() || *next == '_' || *next == '.')
            .collect::<String>()
    };
    let mut names = HashSet::new();
    for text in texts {
        let Some(package) = text.lines().find_map(|line| line.strip_prefix("package ")) else {
            continue;
        };
        let package = word(package);
        for mut line in text.lines() {
            for modifier in ["internal ", "open ", "abstract ", "data ", "sealed "] {
                line = line.strip_prefix(modifier).unwrap_or(line);
            }
            let declared = line
                .strip_prefix("class ")
                .or_else(|| line.strip_prefix("object "));
            if let Some(name) = declared {
                names.insert(format!("{package}.{}", word(name)));
            }
        }
    }
    names
}

#[test]
fn two_plugins_hosts_share_no_class_name() {
    let folder = tempfile::tempdir().unwrap();
    let todo = class_names(&write_host(folder.path(), "com.example.todo"));
    let other = class_names(&write_host(folder.path(), "org.example.todo"));
    let hot = format!("{HOST_PACKAGE}.dev.hot.");

    assert!(todo
        .iter()
        .any(|name| name.ends_with(".process.HostService")));
    let shared: Vec<_> = todo
        .intersection(&other)
        .filter(|name| !name.starts_with(&hot))
        .collect();
    assert_eq!(shared, Vec::<&String>::new());
}

/// How much of a file's text a failure quotes.
const CONTEXT_CHARS: usize = 80;

#[test]
fn every_name_of_the_shared_package_moves() {
    let folder = tempfile::tempdir().unwrap();
    let texts = write_host(folder.path(), "com.example.moved");
    for text in &texts {
        for shared in [HOST_PACKAGE.to_owned(), HOST_PACKAGE.replace('.', "/")] {
            for (start, _) in text.match_indices(&shared) {
                let rest = &text[start + shared.len()..];
                let stays = [".p_moved_", "/p_moved_", ".dev.hot", "/dev/hot"]
                    .iter()
                    .any(|prefix| rest.starts_with(prefix));
                let context: String = rest.chars().take(CONTEXT_CHARS).collect();
                assert!(stays, "{shared}{context}");
            }
        }
    }
    let descriptor_name = texts
        .iter()
        .find_map(|text| text.split_once("<projectService serviceImplementation=\""))
        .and_then(|(_, rest)| rest.split_once('"'))
        .map(|(name, _)| name.to_owned())
        .unwrap();
    assert!(class_names(&texts).contains(&descriptor_name));
}

#[test]
fn a_regeneration_leaves_the_unchanged_files_and_drops_the_gone_ones() {
    let folder = tempfile::tempdir().unwrap();
    let first = write_host(folder.path(), "com.example.again");
    let file = folder.path().join("com.example.again").join(MESSAGE_TYPE);
    let written = fs::metadata(&file).unwrap().modified().unwrap();
    let gone = file.with_file_name("Gone.kt");
    fs::write(&gone, "package gone").unwrap();

    let second = write_host(folder.path(), "com.example.again");

    assert_eq!(second, first);
    assert_eq!(fs::metadata(&file).unwrap().modified().unwrap(), written);
    assert!(!gone.exists());
}

#[test]
fn the_protocol_pair_accepts_the_shipped_host_and_refuses_another_version() {
    assert_protocol_pair(&template(), protocol_version()).unwrap();
    let other = tempfile::tempdir().unwrap();
    let file = other.path().join(MESSAGE_TYPE);
    fs::create_dir_all(file.parent().unwrap()).unwrap();
    fs::write(&file, "val PROTOCOL_VERSION: Int get() = 1\n").unwrap();

    let refusal = assert_protocol_pair(other.path(), protocol_version())
        .unwrap_err()
        .to_string();

    assert!(refusal.contains("protocol version 1,"), "{refusal}");
    assert!(refusal.contains("bun run build"), "{refusal}");
}

// The host compiles against whatever IDE builds the plugin, which may be newer than the manifest's
// since-build. `FileEditorManager` is a class in Java before build 263: compiled against 263,
// `getInstance` reads a Companion field 262 does not have
#[test]
fn the_host_reaches_file_editor_manager_as_a_service() {
    let offenders: Vec<_> = fs::read_dir(template().join("src"))
        .unwrap()
        .map(|source_set| source_set.unwrap().path().join("kotlin"))
        .filter(|kotlin| kotlin.is_dir())
        .flat_map(|kotlin| files_under(&kotlin))
        .filter(|file| file.extension().is_some_and(|extension| extension == "kt"))
        .filter(|file| {
            let text = fs::read_to_string(file).unwrap();
            text.contains("FileEditorManager.getInstance(")
        })
        .collect();

    assert_eq!(
        offenders,
        Vec::<PathBuf>::new(),
        "use project.service<FileEditorManager>()"
    );
}
