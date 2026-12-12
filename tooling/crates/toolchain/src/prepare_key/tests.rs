use std::fs;
use std::path::Path;

use serde_json::{json, Value};

use crate::prepare_key::hash::contents;
use crate::prepare_key::packages::package_files;
use crate::prepare_key::prepare_key;
use crate::prepare_key::walk::walk_files;

const WALK_DEPTH: usize = 10;

fn write(root: &Path, name: &str, text: &str) {
    let file = root.join(name);
    fs::create_dir_all(file.parent().unwrap()).unwrap();
    fs::write(file, text).unwrap();
}

fn plugin() -> tempfile::TempDir {
    let root = tempfile::tempdir().unwrap();
    write(
        root.path(),
        "entrypoints/greet.action.ts",
        "export const a = 1;\n",
    );
    // A package file at the root ends the climb for lock files
    write(root.path(), "bun.lock", "");
    root
}

fn request(root: &Path) -> Value {
    json!({
        "root": root,
        "flags": { "command": "prepare", "dev": true },
        "watched": [],
        "runtime": "v24 win32 x64",
        "frameworkRoot": root.join(".intellij-svelte/framework"),
    })
}

fn key(request: &Value) -> Option<String> {
    serde_json::from_str(&prepare_key(&request.to_string()).unwrap()).unwrap()
}

#[test]
fn the_key_is_the_same_until_an_input_changes() {
    let root = plugin();
    let request = request(root.path());
    let before = key(&request).unwrap();
    assert_eq!(before.len(), 64);
    assert_eq!(key(&request).unwrap(), before);

    write(
        root.path(),
        "entrypoints/greet.action.ts",
        "export const a = 2;\n",
    );
    assert_ne!(key(&request).unwrap(), before);
}

#[test]
fn a_flag_the_ide_and_the_runtime_are_part_of_the_key() {
    let root = plugin();
    let base = request(root.path());
    let before = key(&base);
    for (field, value) in [
        (
            "flags",
            json!({ "command": "prepare", "dev": true, "no-hot-fields": true }),
        ),
        ("ide", json!({ "home": "C:/ide", "build": "WS-1" })),
        ("runtime", json!("v25 win32 x64")),
    ] {
        let mut changed = base.clone();
        changed
            .as_object_mut()
            .unwrap()
            .insert(field.to_owned(), value);
        assert_ne!(key(&changed), before, "{field}");
    }
}

#[test]
fn a_watched_folder_is_part_of_the_key_even_when_missing() {
    let root = plugin();
    let outside = tempfile::tempdir().unwrap();
    write(outside.path(), "lib.jar", "one");
    let mut request = request(root.path());
    request["watched"] = json!([outside.path(), outside.path().join("gone")]);
    let before = key(&request).unwrap();
    write(outside.path(), "lib.jar", "two");
    assert_ne!(key(&request).unwrap(), before);
}

#[test]
fn what_prepare_writes_is_not_part_of_the_key() {
    let root = plugin();
    let request = request(root.path());
    let before = key(&request);
    write(root.path(), ".intellij-svelte/host/plugin.xml", "<x/>");
    write(root.path(), "node_modules/a/index.js", "");
    write(root.path(), "shared/window/target/release/a.d", "");
    assert_eq!(key(&request), before);
}

#[test]
fn a_file_removed_after_it_was_found_is_left_out() {
    let root = plugin();
    let files = walk_files(root.path(), &[], WALK_DEPTH).unwrap();
    fs::remove_file(&files[0].absolute).unwrap();
    assert!(contents(&files).is_some());
}

#[cfg(windows)]
#[test]
fn a_locked_file_leaves_the_key_unknown_without_failing() {
    use std::os::windows::fs::OpenOptionsExt;

    let root = plugin();
    let _lock = fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(root.path().join("bun.lock"))
        .unwrap();
    assert!(key(&request(root.path())).is_none());
}

#[test]
fn files_come_sorted_and_too_many_are_none() {
    let root = plugin();
    let files = walk_files(root.path(), &[], 2).unwrap();
    let names: Vec<&str> = files.iter().map(|file| file.relative.as_str()).collect();
    assert_eq!(names, ["bun.lock", "entrypoints/greet.action.ts"]);
    assert!(walk_files(root.path(), &[], 1).is_none());
    assert!(walk_files(&root.path().join("gone"), &[], 1)
        .unwrap()
        .is_empty());
}

#[test]
fn the_climb_for_package_files_ends_at_a_lock_file() {
    let root = plugin();
    write(root.path(), "packages/demo/package.json", "{}");
    let names: Vec<String> = package_files(&root.path().join("packages/demo"))
        .into_iter()
        .map(|file| file.relative)
        .collect();
    let climbed = Path::new("..").join("..").join("bun.lock");
    assert_eq!(
        names,
        ["package.json".to_owned(), climbed.display().to_string()]
    );
}
