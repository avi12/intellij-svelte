//! What is a stylesheet, and how an edit of one reaches the page.

use crate::app::tests::bundled::run;
use crate::app::tests::{Served, QUIET};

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

/// A Svelte whose components are their styles, scoped by nothing.
const STYLED_COMPILER: (&str, &str) = (
    "node_modules/svelte/compiler.js",
    "export const compile = source => ({
  js: { code: \"export default 1;\", map: { toUrl: () => \"\" } },
  css: { code: source.replace(\"<style>\", \"\").replace(\"</style>\", \"\") },
  warnings: []
});",
);

/// A transform of stylesheets, which says what it was given.
const STYLING: (&str, &str) = (
    "style.mjs",
    "import { readFileSync } from \"node:fs\";
export default ({ id, source }) => {
  if (!id.endsWith(\".css\")) return undefined;
  const inputs = [\"color.txt\"];
  const color = readFileSync(new URL(\"./color.txt\", import.meta.url), \"utf8\");
  if (color === \"none\") return { error: \"no color\", inputs };
  const css = source.replace(\"COLOR\", color) + `/* ${id.split(\"/\").pop()} */`;
  return id.endsWith(\".module.css\") ? { css, names: { a: \"a_1 b_2\" }, inputs } : { css, inputs };
};",
);

fn styled(files: &[(&str, &str)]) -> Served {
    let shared = [STYLED_COMPILER, STYLING, ("color.txt", "red")];
    let all: Vec<(&str, &str)> = shared.into_iter().chain(files.iter().copied()).collect();
    Served::start_asking("unrelated.js", "", &all, &["--transform", "style.mjs"])
}

#[test]
fn every_stylesheet_goes_through_the_projects_transform() {
    let served = styled(&[
        ("App.svelte", "<style>p { color: COLOR }</style>"),
        ("a.css", "\u{feff}b { color: COLOR }"),
        ("a.module.css", ".a { color: COLOR }"),
        ("typed.css", "i { color: COLOR }"),
        (
            "main.js",
            "import \"./App.svelte\"; import \"./a.css\"; import \"./a.module.css\";
import sheet from \"./typed.css\" with { type: \"css\" };",
        ),
    ]);
    let component = served.module("App.svelte");
    assert!(component.contains("p { color: red }/* App.svelte.css */"));
    // The style is in the page before anything of the component runs
    let put = component.find("globalThis.webHotStyle(").unwrap();
    assert!(put < component.find("export default 1").unwrap());
    let sheet = served.module("a.css");
    assert!(sheet.contains("\"b { color: red }/* a.css */\""), "{sheet}");
    let module = served.module("a.module.css");
    assert!(
        module.contains("get \"a\"() { return \"a_1 b_2\"; }"),
        "{module}"
    );
    let typed = served.module("typed.css?type=css");
    assert!(
        typed.contains("webHotSheet(import.meta.hot, css)"),
        "{typed}"
    );
    assert!(!typed.contains("webHotStyle"), "{typed}");
    // An edit of what the transform read reaches each of them
    let event = served.edit_under("App.svelte", "color.txt", "blue");
    let boundaries = event["boundaries"].as_array().unwrap();
    assert_eq!(boundaries.len(), 4, "{event}");
    assert!(served.module("App.svelte").contains("color: blue"));
}

#[test]
fn what_a_transform_read_before_it_failed_mends_the_module() {
    let served = styled(&[
        ("a.css", "b { color: COLOR }"),
        ("main.js", "import \"./a.css\";"),
    ]);
    served.module("a.css");
    let color = served.folder.path().join("color.txt");
    std::fs::write(&color, "none").unwrap();
    // The page is told nothing of what did not build
    assert!(served.events.recv_timeout(QUIET).is_err());
    std::fs::write(&color, "green").unwrap();
    assert_eq!(served.next_event()["type"], "update");
    assert!(served.module("a.css").contains("color: green"));
}

#[test]
fn an_edit_of_an_image_is_an_update_of_the_sheet_that_shows_it() {
    let served = Served::start_among(
        "unrelated.js",
        "",
        &[
            ("a.css", "p { background: url(./a.svg) }"),
            ("a.svg", "<svg/>"),
            ("main.js", "import \"./a.css\";"),
        ],
    );
    let before = served.module("a.css");
    let event = served.edit_under("a.css", "a.svg", "<svg></svg>");
    assert_eq!(event["type"], "update", "{event}");
    assert_ne!(served.module("a.css"), before);
}

#[test]
fn an_imported_sheet_is_a_part_of_the_one_that_imports_it() {
    let served = Served::start_among(
        "unrelated.js",
        "",
        &[
            (
                "a.css",
                "/*\n@import \"./missing.css\";\n*/\n@import \"b.css\" print;\np { color: red }",
            ),
            ("b.css", "i { color: blue }"),
            ("main.js", "import \"./a.css\";"),
        ],
    );
    let sheet = served.module("a.css");
    assert!(
        sheet.contains("@media print{\" + __webHotPart0.rules"),
        "{sheet}"
    );
    let part = served.module("b.css?css-part");
    assert!(
        part.contains("export const rules = \"i { color: blue }\""),
        "{part}"
    );
    assert!(!part.contains("webHotStyle"), "{part}");
    let event = served.edit_under("a.css", "b.css", "i { color: green }");
    assert_eq!(event["type"], "update", "{event}");
}

/// The page has the module in one form, so it is told of that one alone.
#[test]
fn an_edit_of_a_typed_import_is_an_update_of_the_form_the_page_has() {
    let served = Served::start_among(
        "unrelated.js",
        "",
        &[
            ("a.css", "p { color: red }"),
            ("a.json", "{\"a\":1}"),
            (
                "main.js",
                "import sheet from \"./a.css\" with { type: \"css\" };
import data from \"./a.json\" with { type: \"json\" };",
            ),
        ],
    );
    let main = served.module("main.js");
    assert!(!main.contains("with {"), "{main}");
    served.module("a.css?type=css");
    let data = served.module("a.json?type=json");
    assert!(
        data.contains("export default JSON.parse(\"{\\\"a\\\":1}\");"),
        "{data}"
    );
    assert!(!data.contains("as \"a\""), "{data}");
    let event = served.edit_under("a.css?type=css", "a.css", "p { color: blue }");
    let boundaries = event["boundaries"].as_array().unwrap();
    assert_eq!(boundaries.len(), 1, "{event}");
    let id = boundaries[0]["id"].as_str().unwrap();
    assert!(id.ends_with("a.css?type=css"), "{event}");
    assert!(served.module("a.css?type=css").contains("blue"));
    let url = |code: &str| {
        let (_, version) = code.split_once("a.json?v=").unwrap();
        version.split_once('&').unwrap().0.to_owned()
    };
    std::fs::write(served.folder.path().join("a.json"), "{\"a\":2}").unwrap();
    assert_eq!(served.next_event()["type"], "restart");
    assert_ne!(url(&served.module("main.js")), url(&main));
}

#[test]
fn a_module_says_what_it_imports_for_the_order_of_the_styles() {
    let served = Served::start_among(
        "unrelated.js",
        "",
        &[
            ("a.css", ""),
            ("b.js", ""),
            (
                "main.js",
                "import \"./b.js\"; import \"./a.css\"; import(\"./b.js\");",
            ),
        ],
    );
    let code = served.module("main.js");
    let (_, about) = code.split_once("globalThis.webHot(").unwrap();
    let about = about.split_once(");").unwrap().0;
    let about: serde_json::Value = serde_json::from_str(about).unwrap();
    let names = |list: &str| -> Vec<String> {
        let ids = about[list].as_array().unwrap().iter();
        ids.map(|id| id.as_str().unwrap().rsplit('/').next().unwrap().to_owned())
            .collect()
    };
    assert_eq!(names("imports"), ["b.js", "a.css"]);
    assert_eq!(names("loads"), ["b.js"]);
}
