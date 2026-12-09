//! What is a stylesheet, and how an edit of one reaches the page.

use crate::app::tests::bundled::run;
use crate::app::tests::Served;

#[test]
fn a_script_named_like_a_css_module_keeps_its_named_exports() {
    let files = [
        (
            "node_modules/three/package.json",
            r#"{"name":"three","type":"module","exports":"./three.module.js"}"#,
        ),
        (
            "node_modules/three/three.module.js",
            "export const REVISION = \"170\";",
        ),
        ("a.module.js", "export const x = \"own\";"),
        (
            "main.js",
            "import { x } from \"./a.module.js\";\nimport { REVISION } from \"three\";\n\
             console.log(x, REVISION);",
        ),
    ];
    let served = Served::start_among("unrelated.js", "", &files);
    assert_eq!(run(&served), "own 170");
}

/// The server writes a stylesheet's module, so it knows that it takes its own updates without a
/// browser saying so.
#[test]
fn an_edit_of_a_plain_stylesheet_is_an_update_of_it_alone() {
    let files = [
        ("a.css", "p { color: red }"),
        ("main.js", "import \"./a.css\";"),
    ];
    let served = Served::start_among("unrelated.js", "", &files);
    served.module("a.css");
    for color in ["blue", "green"] {
        let css = format!("p {{ color: {color} }}");
        std::fs::write(served.folder.path().join("a.css"), css).unwrap();
        let event = served.next_event();
        assert_eq!(event["type"], "update", "{event}");
        assert!(served.module("a.css").contains(color));
    }
}
