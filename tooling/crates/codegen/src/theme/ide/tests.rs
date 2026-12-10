use std::fs::{self, File};
use std::io::Write;

use zip::write::SimpleFileOptions;
use zip::ZipWriter;

use crate::theme::ide::{kind, read_jars, Entry, SCHEMES, UI_METADATA};

fn jar(path: &std::path::Path, entries: &[(&str, &str)]) {
    let mut writer = ZipWriter::new(File::create(path).unwrap());
    for (name, text) in entries {
        writer
            .start_file(*name, SimpleFileOptions::default())
            .unwrap();
        writer.write_all(text.as_bytes()).unwrap();
    }
    writer.finish().unwrap();
}

#[test]
fn an_entry_is_told_by_its_name() {
    assert_eq!(
        kind("themes/expUI/dark.theme.json"),
        Some(Entry::BundledTheme)
    );
    assert_eq!(kind("colorSchemes/high.xml"), Some(Entry::BundledScheme));
    assert_eq!(kind(SCHEMES), Some(Entry::DefaultSchemes));
    assert_eq!(kind("themes/.theme.json"), None);
    assert_eq!(kind("icons/a.xml"), None);
}

#[test]
fn the_keys_come_from_the_jars_and_the_first_jar_that_holds_an_entry_gives_it() {
    let ide = tempfile::tempdir().unwrap();
    let lib = ide.path().join("lib");
    fs::create_dir_all(lib.join("modules")).unwrap();
    jar(
        &lib.join("a.jar"),
        &[
            (UI_METADATA, r#"{ "ui": [{ "key": "A.b" }] }"#),
            ("themes/one.theme.json", r#"{ "ui": { "C": { "d": 1 } } }"#),
        ],
    );
    jar(
        &lib.join("modules").join("b.jar"),
        &[
            (UI_METADATA, r#"{ "ui": [{ "key": "Ignored" }] }"#),
            (
                SCHEMES,
                r#"<scheme><colors><option name="CARET_COLOR"/></colors></scheme>"#,
            ),
        ],
    );
    let keys = read_jars(ide.path(), "WS-1".to_owned()).unwrap();
    let found: Vec<&str> = keys.ui_keys.iter().map(|one| one.key.as_str()).collect();
    assert_eq!(found, ["A.b", "C.d"]);
    assert_eq!(keys.colors, ["CARET_COLOR"]);
}

#[test]
fn an_ide_without_theme_files_is_named_with_the_missing_one() {
    let ide = tempfile::tempdir().unwrap();
    let error = read_jars(ide.path(), "WS-1".to_owned()).err().unwrap();
    assert!(error.to_string().contains(UI_METADATA));
}
