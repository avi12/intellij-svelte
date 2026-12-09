//! Installed packages: Svelte sources, `CommonJS`, and edits of either.

use std::collections::HashMap;
use std::path::Path;
use std::process::Command;

use crate::app::tests::{Served, UNTYPED};
use crate::urls::{module_of, DEPENDENCIES, MODULES};

/// Writes a chunk and those it imports, which are its neighbours.
fn write_chunk(served: &Served, folder: &Path, name: &str) {
    if folder.join(name).exists() {
        return;
    }
    let content = served.app.dependencies.chunk(name).unwrap();
    std::fs::write(folder.join(name), content.as_bytes()).unwrap();
    for part in content.split('"') {
        let neighbour = part
            .strip_prefix("./")
            .filter(|found| served.app.dependencies.chunk(found).is_some());
        if let Some(neighbour) = neighbour {
            write_chunk(served, folder, neighbour);
        }
    }
}

/// Runs a page's entry in Node as the server serves it, and returns what it prints.
pub(super) fn run(served: &Served) -> String {
    let folder = tempfile::tempdir().unwrap();
    let page = served.app.page(0).unwrap();
    let mut names: HashMap<String, String> = HashMap::new();
    let mut queue = vec![(page.entry.clone(), "main.js".to_owned())];
    while let Some((id, name)) = queue.pop() {
        let mut code = served.app.serve_module(&page, &id).unwrap();
        code = code.replace("import.meta.hot = globalThis.webHot(", "void (");
        let urls: Vec<String> = code
            .split('"')
            .filter(|part| part.starts_with(MODULES) || part.starts_with(DEPENDENCIES))
            .map(str::to_owned)
            .collect();
        for url in urls {
            if let Some(chunk) = url.strip_prefix(DEPENDENCIES) {
                write_chunk(served, folder.path(), chunk);
                code = code.replace(&url, &format!("./{chunk}"));
                continue;
            }
            let (path, query) = url.split_once('?').unwrap();
            let (_, found) = module_of(path, query).unwrap();
            let next = format!("m{}.js", names.len());
            let file = names.entry(found.clone()).or_insert_with(|| {
                queue.push((found, next.clone()));
                next
            });
            code = code.replace(&url, &format!("./{file}"));
        }
        std::fs::write(folder.path().join(name), code).unwrap();
    }
    std::fs::write(folder.path().join("package.json"), r#"{"type":"module"}"#).unwrap();
    let run = Command::new("node")
        .arg(folder.path().join("main.js"))
        .output()
        .unwrap();
    assert!(
        run.status.success(),
        "{}",
        String::from_utf8_lossy(&run.stderr)
    );
    String::from_utf8_lossy(&run.stdout).trim().to_owned()
}

const KIT: [(&str, &str); 5] = [
    (
        "node_modules/kit/package.json",
        r#"{"name":"kit","type":"module","svelte":"./index.js","exports":{".":{"svelte":"./index.js"}}}"#,
    ),
    (
        "node_modules/kit/index.js",
        "export { default as Button } from \"./Button.svelte\";\nexport { label } from \"./label.js\";",
    ),
    ("node_modules/kit/Button.svelte", "<button>kit</button>"),
    ("node_modules/kit/label.js", "export const label = \"first\";"),
    (
        "main.js",
        "import { Button, label } from \"kit\"; console.log(Button, label);",
    ),
];

#[test]
fn svelte_sources_of_an_installed_package_are_compiled_and_swap_when_edited() {
    let served = Served::start_among("unrelated.js", "", &KIT);
    served.module("main.js");
    served.module("node_modules/kit/index.js");
    let button = served.module("node_modules/kit/Button.svelte");
    assert!(button.contains("<button>kit</button>"), "{button}");
    let button = "node_modules/kit/Button.svelte";
    let event = served.edit_under(button, button, "<button>changed</button>");
    assert_eq!(event["type"], "update", "{event}");
    assert!(served.module(button).contains("changed"));
}

#[test]
fn an_edited_script_of_an_installed_package_reaches_its_importer() {
    let served = Served::start_among("unrelated.js", "", &KIT);
    assert_eq!(run(&served), "<button>kit</button> first");
    let label = "node_modules/kit/label.js";
    let event = served.edit_under("main.js", label, "export const label = \"second\";");
    assert_eq!(
        event["boundaries"].as_array().map(Vec::len),
        Some(1),
        "{event}"
    );
    assert_eq!(run(&served), "<button>kit</button> second");
}

const WORDS: [(&str, &str); 3] = [
    (
        "node_modules/words/package.json",
        r#"{"name":"words","main":"index.js"}"#,
    ),
    (
        "node_modules/words/index.js",
        "const words = {}; for (const name of [\"shout\"]) words[name] = require(\"./shout.js\");\n\
         module.exports = words;",
    ),
    (
        "node_modules/words/shout.js",
        "module.exports = s => s.toUpperCase();",
    ),
];

fn words(main: &str) -> Served {
    let mut files = WORDS.to_vec();
    files.push(("main.js", main));
    Served::start_among("svelte.config.mjs", UNTYPED, &files)
}

#[test]
fn named_imports_of_a_common_js_dependency_run() {
    let served = words(
        "import { shout } from \"words\";\nimport * as all from \"words\";\n\
         export { shout as again } from \"words\";\nconsole.log(shout(\"a\") + all.shout(\"b\"));",
    );
    assert_eq!(run(&served), "AB");
}

#[test]
fn everything_of_a_common_js_dependency_can_be_exported_on() {
    let files = [
        ("all.js", "export * from \"words\";"),
        (
            "main.js",
            "import { shout } from \"./all.js\"; console.log(shout(\"c\"));",
        ),
    ];
    let served = Served::start_among("unrelated.js", "", &[&WORDS[..], &files[..]].concat());
    assert_eq!(run(&served), "C");
}

#[test]
fn an_edit_inside_a_common_js_dependency_reaches_its_importer() {
    let served = words("import { shout } from \"words\"; console.log(shout(\"a\"));");
    assert_eq!(run(&served), "A");
    let shout = "node_modules/words/shout.js";
    served.edit_under("main.js", shout, "module.exports = s => s + s;");
    assert_eq!(run(&served), "aa");
}
