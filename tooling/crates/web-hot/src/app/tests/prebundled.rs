//! Packages bundled ahead, and imports that skip a package's barrel.

use crate::app::tests::bundled::run;
use crate::app::tests::Served;

/// A package of plain scripts with two entries over one piece of state.
const STATE: [(&str, &str); 5] = [
    (
        "node_modules/state/package.json",
        r#"{"name":"state","type":"module","exports":{".":"./index.js","./later":"./later.js"}}"#,
    ),
    (
        "node_modules/state/index.js",
        "export { seen } from \"./shared.js\";\nexport const label = \"first\";",
    ),
    (
        "node_modules/state/later.js",
        "export { seen } from \"./shared.js\";",
    ),
    ("node_modules/state/shared.js", "export const seen = [];"),
    (
        "main.js",
        "import { seen, label } from \"state\"; seen.push(label); console.log(seen.join());",
    ),
];

#[test]
fn a_package_of_plain_scripts_is_bundled_and_swaps_when_edited() {
    let served = Served::start_among("unrelated.js", "", &STATE);
    let index = served.module("node_modules/state/index.js");
    assert!(index.contains("export * from \"/@dep/"), "{index}");
    assert_eq!(run(&served), "first");
    // An entry nothing imported yet is already bundled, over the same state
    served.module("main.js");
    std::fs::write(
        served.folder.path().join("main.js"),
        "import { seen } from \"state\"; import { seen as again } from \"state/later\";\n\
         console.log(String(seen === again));",
    )
    .unwrap();
    served.next_event();
    assert_eq!(run(&served), "true");
    let file = "node_modules/state/index.js";
    let edited = STATE[1].1.replace("first", "second");
    std::fs::write(served.folder.path().join(file), edited).unwrap();
    served.next_event();
    let swapped = served.module(file);
    assert_ne!(swapped, index);
}

/// A component library whose entry only passes names on.
const LIBRARY: [(&str, &str); 6] = [
    (
        "node_modules/icons/package.json",
        r#"{"name":"icons","type":"module","sideEffects":false,"exports":{".":{"svelte":"./index.js"}}}"#,
    ),
    (
        "node_modules/icons/index.js",
        "export * from \"./all.js\";\nexport * as every from \"./all.js\";",
    ),
    (
        "node_modules/icons/all.js",
        "export { default as Camera } from \"./Camera.svelte\";\n\
         export { default as Phone } from \"./Phone.svelte\";",
    ),
    ("node_modules/icons/Camera.svelte", "<i>camera</i>"),
    ("node_modules/icons/Phone.svelte", "<i>phone</i>"),
    (
        "main.js",
        "import { Camera } from \"icons\"; console.log(Camera);",
    ),
];

#[test]
fn an_import_through_a_barrel_loads_only_the_file_it_names() {
    let served = Served::start_among("unrelated.js", "", &LIBRARY);
    let main = served.module("main.js");
    assert!(main.contains("/icons/Camera.svelte"), "{main}");
    assert!(!main.contains("/icons/index.js"), "{main}");
    assert_eq!(run(&served), "<i>camera</i>");
    // The barrel now gives the name another file
    let moved = LIBRARY[2].1.replace("./Camera.svelte", "./Phone.svelte");
    let event = served.edit_under("main.js", "node_modules/icons/all.js", &moved);
    assert_eq!(event["type"], "update", "{event}");
    assert_eq!(run(&served), "<i>phone</i>");
}

#[test]
fn a_package_that_imports_the_text_of_a_file_is_bundled_too() {
    let files = [
        (
            "node_modules/query/package.json",
            r#"{"name":"query","type":"module","exports":"./index.js"}"#,
        ),
        (
            "node_modules/query/index.js",
            "import text from \"./all.sql\" with { type: \"text\" };\n\
             import list from \"./list.data\" with { type: \"json\" };\n\
             export const query = `${text}${list[0]}`;",
        ),
        ("node_modules/query/all.sql", "select * from "),
        ("node_modules/query/list.data", "[\"t\"]"),
        (
            "main.js",
            "import { query } from \"query\"; console.log(query);",
        ),
    ];
    let served = Served::start_among("unrelated.js", "", &files);
    let index = served.module("node_modules/query/index.js");
    assert!(index.contains("export * from \"/@dep/"), "{index}");
    assert_eq!(run(&served), "select * from t");
}
