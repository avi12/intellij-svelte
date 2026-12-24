use crate::files::resolve::{ProjectResolver, Target};
use crate::files::store::fixture::Project;

fn project() -> Project {
    Project::new(&[
        (
            "tsconfig.json",
            r#"{"compilerOptions":{"paths":{"@/*":["./src/*"]}}}"#,
        ),
        ("src/main.ts", ""),
        ("src/format.ts", ""),
        ("src/counter.svelte.ts", ""),
        ("src/Panel.svelte", ""),
        (
            "node_modules/kit/package.json",
            r#"{"name":"kit","exports":{".":{"node":"./node.js","development":"./dev.js","default":"./prod.js"}}}"#,
        ),
        ("node_modules/kit/node.js", ""),
        ("node_modules/kit/dev.js", ""),
        ("node_modules/kit/prod.js", ""),
        (
            "src/nested/node_modules/kit/package.json",
            r#"{"name":"kit","main":"other.js"}"#,
        ),
        ("src/nested/node_modules/kit/other.js", ""),
        ("src/nested/deep.ts", ""),
        ("src/twin.js", ""),
        ("src/twin.ts", ""),
    ])
}

#[test]
fn project_imports_resolve_to_source_files() {
    let project = project();
    let resolver = ProjectResolver::new(&project.config());
    let cases = [
        ("./format", "src/format.ts"),
        ("./format.js", "src/format.ts"),
        ("@/format.ts", "src/format.ts"),
        ("./counter.svelte", "src/counter.svelte.ts"),
        ("./counter.svelte.js", "src/counter.svelte.ts"),
        ("@/Panel.svelte", "src/Panel.svelte"),
    ];
    for (specifier, file) in cases {
        let found = resolver
            .resolve(&project.id("src/main.ts"), specifier)
            .unwrap();
        assert_eq!(found, Target::Project(project.id(file)), "{specifier}");
    }
}

#[test]
fn dependencies_use_the_conditions_and_the_root_copy() {
    let project = project();
    let resolver = ProjectResolver::new(&project.config());
    for importer in ["src/main.ts", "src/nested/deep.ts"] {
        let found = resolver.resolve(&project.id(importer), "kit").unwrap();
        let Target::Dependency(url) = found else {
            panic!("kit is a dependency");
        };
        assert!(url.as_str().starts_with("file:///"));
        assert!(url.path().ends_with("/node_modules/kit/dev.js"), "{url}");
        assert!(!url.path().contains("nested"), "{url}");
    }
}

#[test]
fn builtins_are_kept_and_missing_files_fail() {
    let project = project();
    let resolver = ProjectResolver::new(&project.config());
    let main = project.id("src/main.ts");
    assert_eq!(
        resolver.resolve(&main, "fs").unwrap(),
        Target::Kept("node:fs".to_owned())
    );
    assert!(resolver.resolve(&main, "./absent").is_err());
    assert_eq!(
        resolver.resolve(&main, "editor").unwrap(),
        Target::Kept("editor".to_owned())
    );
}

#[test]
fn aliases_named_modules_and_rooted_paths_lead_to_project_files() {
    let project = project();
    let root = project.root();
    let aliases = [("$lib".to_owned(), root.join("src"))];
    let modules = [("virtual:sheets".to_owned(), root.join("src/format.ts"))];
    let mut config = project.config();
    config.aliases = aliases.to_vec();
    config.modules = modules.to_vec();
    let resolver = ProjectResolver::new(&config);
    let importer = project.id("src/main.ts");
    for specifier in ["$lib/format.ts", "virtual:sheets", "/src/format.ts"] {
        let target = resolver.resolve(&importer, specifier).unwrap();
        let expected = Target::Project(project.id("src/format.ts"));
        assert_eq!(target, expected, "{specifier}");
    }
}

#[test]
fn a_query_stays_on_the_id_and_makes_a_dependency_the_servers() {
    let project = project();
    let resolver = ProjectResolver::new(&project.config());
    let main = project.id("src/main.ts");
    for (specifier, file) in [
        ("./format.ts?raw", "src/format.ts?raw"),
        ("/src/format.ts?url", "src/format.ts?url"),
        ("kit?raw", "node_modules/kit/dev.js?raw"),
    ] {
        let found = resolver.resolve(&main, specifier);
        let Ok(Target::Project(id)) = found else {
            panic!("{specifier}: {found:?}");
        };
        assert!(id.as_str().ends_with(file), "{id}");
    }
}

#[test]
fn a_query_the_server_does_not_answer_stays_on_the_id() {
    let project = project();
    let resolver = ProjectResolver::new(&project.config());
    let main = project.id("src/main.ts");
    for (specifier, file) in [
        (
            "./Panel.svelte?component&x=1",
            "src/Panel.svelte?component&x=1",
        ),
        ("./format?worker", "src/format.ts?worker"),
        ("kit?inline", "node_modules/kit/dev.js?inline"),
    ] {
        let found = resolver.resolve(&main, specifier);
        let Ok(Target::Project(id)) = found else {
            panic!("{specifier}: {found:?}");
        };
        assert!(id.as_str().ends_with(file), "{id}");
    }
}

#[test]
fn tsx_files_resolve_without_their_extension() {
    let project = project();
    project.write("src/View.tsx", "");
    let resolver = ProjectResolver::new(&project.config());
    for specifier in ["./View", "./View.js", "./View.jsx"] {
        let found = resolver.resolve(&project.id("src/main.ts"), specifier);
        let expected = Target::Project(project.id("src/View.tsx"));
        assert_eq!(found.unwrap(), expected, "{specifier}");
    }
}

#[test]
fn a_written_js_file_that_exists_is_not_replaced_by_its_typescript_twin() {
    let project = project();
    let resolver = ProjectResolver::new(&project.config());
    let main = project.id("src/main.ts");
    let found = resolver.resolve(&main, "./twin.js").unwrap();
    assert_eq!(found, Target::Project(project.id("src/twin.js")));
    let found = resolver.resolve(&main, "./format.js").unwrap();
    assert_eq!(found, Target::Project(project.id("src/format.ts")));
}
