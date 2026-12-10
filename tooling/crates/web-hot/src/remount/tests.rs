use std::process::Command;

use crate::remount::remounting;

#[test]
fn a_mount_imported_beside_other_names_is_remembered() {
    let code =
        "import { tick, mount as render, unmount } from \"/x/node_modules/svelte/index.js\";\
                render(App);";
    let mounting = remounting(code).unwrap();
    assert!(mounting.contains("import { tick, unmount, mount as __webHotMount,"));
    assert!(mounting.contains("const { mount: render, unmountAll: __webHotUnmountAll }"));
    assert!(mounting.ends_with("render(App);"));
}

#[test]
fn a_mount_of_something_else_is_left_alone() {
    assert!(remounting("import { mount } from \"/x/vue/index.js\";").is_none());
    assert!(remounting("import { tick } from \"/x/node_modules/svelte/index.js\";").is_none());
}

#[test]
fn the_page_keeps_what_it_shows_until_new_code_mounts() {
    let tests = ["mounts", "components"].map(|name| {
        let folder = env!("CARGO_MANIFEST_DIR");
        format!("{folder}/browser/{name}.test.mjs")
    });
    let output = Command::new("node")
        .arg("--test")
        .args(tests)
        .output()
        .unwrap();
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stdout)
    );
}
