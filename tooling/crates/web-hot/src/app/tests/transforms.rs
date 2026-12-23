//! Files that are no script: CSS modules, Sass, and what the project's transform makes.

use crate::app::tests::{Served, UNTYPED};

const HOOK: &str = "import { readFileSync } from \"node:fs\";
import { label } from \"./label.mjs\";
export default ({ id, source }) => {
  if (id.includes(\".svg?component\")) return { code: `export default ${JSON.stringify(id)};` };
  if (!id.endsWith(\".mdx\")) return undefined;
  const title = readFileSync(new URL(\"./title.txt\", import.meta.url), \"utf8\");
  return {
    code: `export default ${JSON.stringify([label, title, source].join(\" \"))};`,
    inputs: [\"title.txt\"]
  };
};";

fn hooked() -> Served {
    let files = [
        ("hook.mjs", HOOK),
        ("label.mjs", "export const label = \"first\";"),
        ("title.txt", "red"),
        ("doc.mdx", "# hi"),
        ("icon.svg", "<svg/>"),
        ("data.json", r#"{"a":1}"#),
        (
            "main.js",
            "import \"./doc.mdx\"; import \"./icon.svg?component\"; import \"./data.json\";",
        ),
    ];
    Served::start_asking("unrelated.js", "", &files, &["--transform", "hook.mjs"])
}

#[test]
fn the_projects_transform_makes_a_module_and_names_what_it_read() {
    let served = hooked();
    assert!(served.module("doc.mdx").contains("first red # hi"));
    let icon = served.module("icon.svg?component");
    assert!(icon.contains("icon.svg?component"), "{icon}");
    // What the transform declines is served as it would be without one
    assert!(served.module("data.json").contains("export const a"));
    served.edit_under("doc.mdx", "title.txt", "blue");
    let code = served.module("doc.mdx");
    assert!(code.contains("first blue"), "{code}");
}

#[test]
fn an_edit_of_the_transform_or_what_it_imports_applies_live() {
    let served = hooked();
    assert!(served.module("doc.mdx").contains("first red"));
    served.edit_under("doc.mdx", "label.mjs", "export const label = \"second\";");
    let code = served.module("doc.mdx");
    assert!(code.contains("second red"), "{code}");
}

#[test]
fn a_css_module_exports_its_scoped_names_and_swaps_without_its_importers() {
    let files = [
        ("a.module.css", ".title { color: red }"),
        (
            "b.module.css",
            ".big { composes: title from \"./a.module.css\"; font-size: 2em }",
        ),
        (
            "main.js",
            "import styles from \"./b.module.css\"; import { title } from \"./a.module.css\";",
        ),
    ];
    let served = Served::start_among("unrelated.js", "", &files);
    let code = served.module("a.module.css");
    assert!(code.contains("_title"), "{code}");
    assert!(code.contains("as \"title\""), "{code}");
    assert!(code.contains("import.meta.hot.accept()"), "{code}");
    let composed = served.module("b.module.css");
    assert!(composed.contains("a.module.css"), "{composed}");
    let event = served.edit_under("a.module.css", "a.module.css", ".title { --tone: blue }");
    assert_eq!(event["type"], "update", "{event}");
    let boundaries = event["boundaries"].as_array().unwrap();
    assert_eq!(boundaries.len(), 1, "{event}");
    assert!(served.module("a.module.css").contains("blue"));
}

#[test]
fn sass_the_project_installed_compiles_stylesheets() {
    let files = [
        (
            "node_modules/sass/package.json",
            r#"{"name":"sass","type":"module","exports":"./index.js"}"#,
        ),
        (
            "node_modules/sass/index.js",
            "import { readFileSync } from \"node:fs\";
import { pathToFileURL } from \"node:url\";
import path from \"node:path\";
export function compileString(source, { url }) {
  const partial = path.join(path.dirname(url.pathname.replace(/^\\/(\\w:)/, \"$1\")), \"_c.scss\");
  const css = source.replace(\"@use 'c';\", readFileSync(partial, \"utf8\"));
  return { css, loadedUrls: [url, pathToFileURL(partial)] };
}",
        ),
        ("_c.scss", ".from-partial {}"),
        ("a.module.scss", "@use 'c';\n.own {}"),
        ("main.js", "import \"./a.module.scss\";"),
    ];
    let served = Served::start_among("svelte.config.mjs", UNTYPED, &files);
    let code = served.module("a.module.scss");
    assert!(
        code.contains("_from-partial") && code.contains("_own"),
        "{code}"
    );
    served.edit_under("a.module.scss", "_c.scss", ".changed {}");
    assert!(served.module("a.module.scss").contains("_changed"));
}

#[test]
fn an_edit_of_an_installed_package_the_config_imports_swaps_the_component() {
    let config = "import mark from \"mark\";
export default { preprocess: { markup: ({ content }) => ({ code: mark + content }) } };";
    let files = [
        (
            "node_modules/mark/package.json",
            r#"{"name":"mark","type":"module","exports":"./index.js"}"#,
        ),
        ("node_modules/mark/index.js", "export default \"first\";"),
    ];
    let served = Served::start_among("svelte.config.js", config, &files);
    assert!(served.served().contains("first<style>"));
    served.edit("node_modules/mark/index.js", "export default \"second\";");
    let code = served.served();
    assert!(code.contains("second<style>"), "{code}");
}

#[test]
fn stylesheets_of_a_dependency_are_compiled_like_the_projects() {
    let files = [
        ("node_modules/theme/a.module.css", ".default {} .card {}"),
        (
            "node_modules/sass/package.json",
            r#"{"name":"sass","type":"module","exports":"./index.js"}"#,
        ),
        (
            "node_modules/sass/index.js",
            "export const compileString = () => ({ css: \".from-sass {}\", loadedUrls: [] });",
        ),
        ("node_modules/theme/b.scss", "$a: 1;"),
        (
            "main.js",
            "import \"./node_modules/theme/a.module.css\"; import \"./node_modules/theme/b.scss\";",
        ),
    ];
    let served = Served::start_among("unrelated.js", "", &files);
    let module = served.module("node_modules/theme/a.module.css");
    assert!(module.contains("_card"), "{module}");
    assert!(!module.contains("as \"default\""), "{module}");
    assert!(served
        .module("node_modules/theme/b.scss")
        .contains(".from-sass"));
}

#[test]
fn a_script_suffix_can_be_handed_to_the_transform() {
    let files = [
        (
            "hook.mjs",
            "export default ({ id }) => id.endsWith(\".view.tsx\") ? { code: \"export default 'hooked';\" } : undefined;",
        ),
        ("a.view.tsx", "export default <p/>;"),
        ("main.js", "import \"./a.view\";"),
    ];
    let extra = ["--transform", "hook.mjs", "--compile", ".view.tsx"];
    let served = Served::start_asking("unrelated.js", "", &files, &extra);
    let code = served.module("a.view.tsx");
    assert!(code.contains("hooked"), "{code}");
}

#[test]
fn mdx_the_project_installed_compiles_documents() {
    let files = [
        (
            "node_modules/@mdx-js/mdx/package.json",
            r#"{"name":"@mdx-js/mdx","type":"module","exports":"./index.js"}"#,
        ),
        (
            "node_modules/@mdx-js/mdx/index.js",
            "export const compile = async (source, { jsxImportSource }) =>
  `export default ${JSON.stringify(`${jsxImportSource ?? \"react\"} ${source}`)};`;",
        ),
        (
            "tsconfig.json",
            r#"{"compilerOptions":{"jsxImportSource":"preact"}}"#,
        ),
        ("doc.mdx", "# hello"),
        ("main.js", "import \"./doc.mdx\";"),
    ];
    let served = Served::start_among("unrelated.js", "", &files);
    let code = served.module("doc.mdx");
    assert!(code.contains("preact # hello"), "{code}");
}

#[test]
fn named_imports_of_a_css_module_read_the_names_it_has_now() {
    let files = [
        ("a.module.css", ".title { color: red }"),
        (
            "main.js",
            "import { title as heading } from \"./a.module.css\";\nconst use = () => [heading, { heading }];",
        ),
    ];
    let served = Served::start_among("unrelated.js", "", &files);
    let code = served.module("main.js");
    assert!(code.contains("import __webHotLive0 from"), "{code}");
    assert!(
        code.contains("[__webHotLive0[\"title\"], { heading: __webHotLive0[\"title\"] }]"),
        "{code}"
    );
}

#[test]
fn an_edit_of_what_a_package_of_the_config_depends_on_swaps_the_component() {
    let config = "import mark from \"mark\";
export default { preprocess: { markup: ({ content }) => ({ code: mark + content }) } };";
    let files = [
        (
            "node_modules/mark/package.json",
            r#"{"name":"mark","type":"module","exports":"./index.js"}"#,
        ),
        (
            "node_modules/mark/index.js",
            "export { default } from \"deep\";",
        ),
        (
            "node_modules/deep/package.json",
            r#"{"name":"deep","type":"module","exports":"./index.js"}"#,
        ),
        ("node_modules/deep/index.js", "export default \"first\";"),
    ];
    let served = Served::start_among("svelte.config.js", config, &files);
    assert!(served.served().contains("first<style>"));
    served.edit("node_modules/deep/index.js", "export default \"second\";");
    let code = served.served();
    assert!(code.contains("second<style>"), "{code}");
}

#[test]
fn the_text_of_any_file_is_a_module_beside_the_file_itself() {
    let files = [
        ("note.md", "# \"hi\""),
        (
            "main.js",
            "import note from \"./note.md\" with { type: \"text\" };\n\
             import source from \"./code.js\" with { type: \"text\" };\n\
             import { one } from \"./code.js\"; console.log(note, source, one);",
        ),
        ("code.js", "export const one = 1;"),
    ];
    let served = Served::start_asking("unrelated.js", "", &files, &[]);
    let code = served.module("main.js");
    assert!(!code.contains("with {"), "{code}");
    assert!(served.module("note.md?text").contains(r##""# \"hi\"""##));
    let text = served.module("code.js?text");
    assert!(
        text.contains(r#"export default "export const one = 1;""#),
        "{text}"
    );
    assert!(served.module("code.js").contains("export const one = 1;"));
}

#[test]
fn a_source_with_a_line_separator_reaches_the_compiler_whole() {
    let transform = "export default ({ id, source }) =>
      id.endsWith(\".mdx\") ? { code: `export default ${JSON.stringify(source)};` } : undefined;";
    let files = [
        ("hook.mjs", transform),
        ("doc.mdx", "a\u{2028}b\u{2029}c"),
        ("main.js", "import \"./doc.mdx\";"),
    ];
    let served = Served::start_asking("unrelated.js", "", &files, &["--transform", "hook.mjs"]);
    let code = served.module("doc.mdx");
    assert!(code.contains("a\u{2028}b\u{2029}c"), "{code}");
}
