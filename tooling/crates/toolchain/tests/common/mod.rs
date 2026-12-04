//! What the parity tests share: the fixtures the TypeScript wrote, and comparing with them text for
//! text, so key order counts.

use std::fs;
use std::path::Path;

use serde_json::Value;
use toolchain::error::{Error, Result};

/// What the fixtures write in place of the temporary folder.
const ROOT_MARK: &str = "<root>";

/// The cases of a fixture file.
pub(crate) fn cases(name: &str) -> Vec<Value> {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures")
        .join(name);
    let text = fs::read_to_string(&path).unwrap();
    serde_json::from_str(&text).unwrap()
}

/// The JSON text of a value, keys in the fixture's order.
pub(crate) fn text_of(value: &Value) -> String {
    serde_json::to_string(value).unwrap()
}

/// Asserts that a call answered what the TypeScript answered: `ok` (or `out`) or the `error`.
pub(crate) fn assert_outcome(actual: Result<String>, case: &Value) {
    match (actual, case.get("error")) {
        (Ok(text), None) => {
            let expected = case.get("ok").or_else(|| case.get("out")).unwrap();
            assert_eq!(text, text_of(expected), "case {}", text_of(case));
        }
        (Err(error), Some(Value::String(message))) => {
            assert_eq!(&error.to_string(), message, "case {}", text_of(case));
        }
        (actual, _) => panic!("case {}: got {actual:?}", text_of(case)),
    }
}

/// Runs `run` with a temporary folder holding `files`, the folder's path in its answer replaced by
/// `<root>` as the fixtures write it.
pub(crate) fn with_folder(
    files: &Value,
    run: impl FnOnce(&str) -> Result<String>,
) -> Result<String> {
    let folder = tempfile::tempdir().unwrap();
    for (file, text) in files.as_object().unwrap() {
        let path = folder.path().join(file);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, text.as_str().unwrap()).unwrap();
    }
    let root = folder.path().to_str().unwrap().to_owned();
    let escaped = serde_json::to_string(&root).unwrap();
    let escaped = escaped.trim_matches('"');
    let forward = root.replace('\\', "/");
    let unmark = |text: &str, own: &str| text.replace(own, ROOT_MARK).replace(&forward, ROOT_MARK);
    match run(&root) {
        Ok(text) => Ok(unmark(&text, escaped)),
        Err(Error::Build(message)) => Err(Error::Build(unmark(&message, &root))),
        Err(error) => Err(error),
    }
}
