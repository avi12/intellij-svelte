use crate::error::{Error, Result};
use crate::files::store::fixture::Project;
use crate::files::store::{Load, ModuleStore};
use crate::module_id::ModuleId;

fn store(project: &Project) -> ModuleStore {
    ModuleStore::new(&project.config())
}

/// Loads with a compiler that returns what it is given; whether the code is new.
fn load(store: &mut ModuleStore, id: &ModuleId) -> Result<bool> {
    match store.load(id)? {
        Load::Ready { is_new } => Ok(is_new),
        Load::Compile { input, pending } => store.finish(pending, Ok(input)),
    }
}

#[test]
fn rewrites_to_ids_and_caches_until_the_source_changes() {
    let project = Project::new(&[
        ("main.ts", "import { a } from \"./a\"; a();"),
        ("a.ts", "export const a = (): void => {};"),
    ]);
    let mut store = store(&project);
    let main = project.id("main.ts");
    let target = project.id("a.ts");
    assert!(load(&mut store, &main).unwrap());
    let module = store.module(&main).unwrap();
    let rewritten = format!("\"{target}\"");
    assert!(module.code.contains(&rewritten), "{}", module.code);
    assert_eq!(module.imports.iter().collect::<Vec<_>>(), [&target]);
    assert!(!load(&mut store, &main).unwrap());
    assert!(!store.has_changed(&main));
    project.write("main.ts", "export {};");
    assert!(store.has_changed(&main));
    assert!(load(&mut store, &main).unwrap());
}

#[test]
fn holds_one_copy_of_a_module_however_often_it_is_edited() {
    const TEXT_BYTES: usize = 200_000;
    const EDITS: usize = 3;
    let source = format!("export const a = \"{}\";", "x".repeat(TEXT_BYTES));
    let edited = source.replacen("xx", "yx", 1);
    let project = Project::new(&[("big.js", source.as_str())]);
    let mut store = store(&project);
    let big = project.id("big.js");
    load(&mut store, &big).unwrap();
    let first = store.held_bytes();
    for _ in 0..EDITS {
        project.write("big.js", &edited);
        assert!(store.has_changed(&big));
        assert!(load(&mut store, &big).unwrap());
        project.write("big.js", &source);
        assert!(load(&mut store, &big).unwrap());
    }
    assert!(!store.has_changed(&big));
    assert!(!load(&mut store, &big).unwrap());
    let held = store.held_bytes();
    assert_eq!(held, first);
    assert!(
        held < TEXT_BYTES + TEXT_BYTES / 2,
        "the cache holds {held} bytes"
    );
}

#[test]
fn the_compiler_gets_the_source_of_a_rune_module() {
    let source = "export const count: number = $state(0);";
    let project = Project::new(&[("main.ts", ""), ("a.svelte.ts", source)]);
    let mut store = store(&project);
    let Load::Compile { input, .. } = store.load(&project.id("a.svelte.ts")).unwrap() else {
        unreachable!("a rune module needs the compiler");
    };
    assert_eq!(input, source);
}

#[test]
fn queries_answer_with_the_text_or_the_place_of_a_file() {
    let project = Project::new(&[
        (
            "main.ts",
            "import a from \"./a.txt?raw\"; import b from \"./a.txt?url\"; export { a, b };",
        ),
        ("a.txt", "say \"hi\""),
    ]);
    let mut store = store(&project);
    let main = project.id("main.ts");
    load(&mut store, &main).unwrap();
    let imports = store.module(&main).unwrap().imports.clone();
    assert_eq!(imports.len(), 2);
    let codes: Vec<String> = imports
        .iter()
        .map(|id| {
            load(&mut store, id).unwrap();
            store.module(id).unwrap().code.to_owned()
        })
        .collect();
    assert_eq!(codes[0], "export default \"say \\\"hi\\\"\";");
    assert!(codes[1].ends_with("/a.txt\";"), "{}", codes[1]);
}

#[test]
fn the_text_attribute_reads_any_file_as_its_text() {
    let project = Project::new(&[
        (
            "main.ts",
            "import a from \"./a.txt\" with { type: \"text\" };\n\
             import b from \"./b.ts\" with { type: \"text\" };\n\
             import { c } from \"./b.ts\"; export { a, b, c };",
        ),
        ("a.txt", "\u{feff}say \"hi\"\u{2028}"),
        ("b.ts", "export const c: number = 1;"),
    ]);
    let mut store = ModuleStore::new(&project.config());
    let main = project.id("main.ts");
    load(&mut store, &main).unwrap();
    let imports = store.module(&main).unwrap().imports.clone();
    assert_eq!(imports.len(), 3, "{imports:?}");
    let codes: Vec<String> = imports
        .iter()
        .map(|id| {
            load(&mut store, id).unwrap();
            store.module(id).unwrap().code.to_owned()
        })
        .collect();
    assert_eq!(codes[0], "export default \"say \\\"hi\\\"\u{2028}\";");
    assert!(codes[1].starts_with("export const c = 1;"), "{}", codes[1]);
    assert_eq!(codes[2], "export default \"export const c: number = 1;\";");
}

#[test]
fn a_host_that_reaches_living_instances_itself_has_no_class_tracked() {
    let project = Project::new(&[("main.ts", "export class Panel { title = 1; }")]);
    let mut config = project.config();
    config.module_format = crate::config::ModuleFormat::Function;
    let main = project.id("main.ts");
    let served = |finish: Option<crate::config::Finish>| {
        let mut store = ModuleStore::new(&config).finishing(finish);
        load(&mut store, &main).unwrap();
        store.module(&main).unwrap().code.to_owned()
    };
    assert!(served(None).contains("__vite_ssr_track__"));
    let finished = served(Some(|_, code| code));
    assert!(!finished.contains("vscode-svelte"), "{finished}");
    assert!(!finished.contains("__vite_ssr_class__"), "{finished}");
}

#[test]
fn a_query_answer_takes_the_function_format_the_host_asked_for() {
    let project = Project::new(&[
        ("main.ts", "import a from \"./a.txt?raw\"; export { a };"),
        ("a.txt", "hi"),
    ]);
    let mut config = project.config();
    config.module_format = crate::config::ModuleFormat::Function;
    let mut store = ModuleStore::new(&config);
    let main = project.id("main.ts");
    load(&mut store, &main).unwrap();
    let raw = store
        .module(&main)
        .unwrap()
        .imports
        .iter()
        .next()
        .cloned()
        .unwrap();
    load(&mut store, &raw).unwrap();
    let code = store.module(&raw).unwrap().code.to_owned();
    assert!(!code.contains("export default"), "{code}");
    assert!(code.contains("__vite_ssr_"), "{code}");
}

#[test]
fn a_new_file_or_variable_changes_the_modules_that_read_them() {
    let project = Project::new(&[
        (
            "main.ts",
            "export const pages = import.meta.glob(\"./pages/*.ts\");",
        ),
        ("env.ts", "export const name = import.meta.env.VITE_NAME;"),
        ("pages/a.ts", ""),
    ]);
    let mut store = store(&project);
    let (main, env) = (project.id("main.ts"), project.id("env.ts"));
    load(&mut store, &main).unwrap();
    load(&mut store, &env).unwrap();
    assert!(store.refresh(true).is_empty());
    project.write("pages/b.ts", "");
    project.write(".env", "VITE_NAME=a");
    assert_eq!(store.refresh(true).len(), 2);
    assert!(load(&mut store, &main).unwrap());
    assert_eq!(store.module(&main).unwrap().imports.len(), 2);
}

#[test]
fn what_the_compiler_rejects_is_not_cached() {
    let project = Project::new(&[("main.ts", ""), ("a.svelte", "<p>")]);
    let mut store = store(&project);
    let id = project.id("a.svelte");
    let Load::Compile { pending, .. } = store.load(&id).unwrap() else {
        unreachable!("a component needs the compiler");
    };
    let rejected = Err(Error::Compile("no".to_owned()));
    assert!(store.finish(pending, rejected).is_err());
    assert!(store.module(&id).is_none() && store.has_changed(&id));
}

#[test]
fn a_failed_module_is_retried_when_files_appear() {
    let project = Project::new(&[("main.ts", "import \"./later\";")]);
    let mut store = store(&project);
    let main = project.id("main.ts");
    assert!(load(&mut store, &main).is_err());
    project.write("later.ts", "");
    assert_eq!(
        store.refresh(true).into_iter().collect::<Vec<_>>(),
        std::slice::from_ref(&main)
    );
    assert!(load(&mut store, &main).is_ok());
}

#[test]
fn a_file_asked_about_in_a_way_of_the_hosts_goes_to_the_compiler_with_its_query() {
    let project = Project::new(&[
        ("main.ts", "import \"./a.ts?worker\";"),
        ("a.ts", "export {};"),
    ]);
    let mut store = store(&project);
    load(&mut store, &project.id("main.ts")).unwrap();
    let id = store
        .module(&project.id("main.ts"))
        .unwrap()
        .imports
        .iter()
        .next()
        .unwrap()
        .clone();
    assert!(id.as_str().ends_with("a.ts?worker"), "{id}");
    let Load::Compile { pending, .. } = store.load(&id).unwrap() else {
        unreachable!("only the host knows what the query means");
    };
    assert_eq!(pending.id, id);
}

#[test]
fn an_import_no_code_uses_stays_when_the_tsconfig_says_so() {
    let source = "import { helper } from \"./side\"; import type { Gone } from \"./gone\"; import { type Kind } from \"./kind\"; export {};";
    let project = Project::new(&[
        ("main.ts", source),
        ("side.ts", "export const helper = 1;"),
        ("kind.ts", ""),
    ]);
    let mut store = ModuleStore::new(&project.config());
    let main = project.id("main.ts");
    load(&mut store, &main).unwrap();
    assert!(!store.module(&main).unwrap().code.contains("side"));
    project.write(
        "tsconfig.json",
        r#"{"compilerOptions":{"verbatimModuleSyntax":true}}"#,
    );
    let mut store = ModuleStore::new(&project.config());
    load(&mut store, &main).unwrap();
    let code = store.module(&main).unwrap().code;
    assert!(
        code.contains("side.ts") && code.contains("kind.ts"),
        "{code}"
    );
    assert!(!code.contains("gone"), "{code}");
    project.write("tsconfig.json", "{}");
    assert!(store.refresh(true).contains(&main));
}

#[test]
fn tsx_is_a_script_whose_jsx_runtime_the_tsconfig_names() {
    let project = Project::new(&[
        ("main.ts", ""),
        (
            "tsconfig.json",
            r#"{"compilerOptions":{"jsxImportSource":"preact"}}"#,
        ),
        (
            "node_modules/preact/package.json",
            r#"{"name":"preact","exports":{"./jsx-runtime":"./jsx.js"}}"#,
        ),
        ("node_modules/preact/jsx.js", ""),
        (
            "View.tsx",
            "export const View = (name: string) => <p>{name}</p>;",
        ),
    ]);
    let mut store = store(&project);
    let view = project.id("View.tsx");
    assert!(matches!(
        store.load(&view).unwrap(),
        Load::Ready { is_new: true }
    ));
    let code = store.module(&view).unwrap().code;
    assert!(code.contains("node_modules/preact/jsx.js"), "{code}");
    assert!(
        !code.contains("<p>") && !code.contains(": string"),
        "{code}"
    );
}

/// Node strips no types under `node_modules`, so the server serves a dependency's TypeScript even
/// for a host that imports its dependencies itself.
#[test]
fn the_typescript_of_a_dependency_is_served_to_a_host_that_imports_the_rest() {
    let project = Project::new(&[
        ("main.ts", "import { a } from \"kit\"; a();"),
        (
            "node_modules/kit/package.json",
            r#"{"type":"module","exports":"./index.ts"}"#,
        ),
        (
            "node_modules/kit/index.ts",
            "import { b } from \"./b.js\"; export const a = (): string => b;",
        ),
        ("node_modules/kit/b.js", "export const b = \"\";"),
    ]);
    let mut store = store(&project);
    let main = project.id("main.ts");
    let kit = project.id("node_modules/kit/index.ts");
    load(&mut store, &main).unwrap();
    let imports = store.module(&main).unwrap().imports;
    assert_eq!(imports.iter().collect::<Vec<_>>(), [&kit]);
    load(&mut store, &kit).unwrap();
    let module = store.module(&kit).unwrap();
    assert!(!module.code.contains(": string"), "{}", module.code);
    // Its scripts are the host's to import
    assert!(
        module.code.contains("\"external:file:///"),
        "{}",
        module.code
    );
}
