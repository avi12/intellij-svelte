use crate::code::expand::Expander;
use crate::code::transform::Language;
use crate::config::{define, Defines};
use crate::files::store::fixture::{profile, Project};

fn expanded(project: &Project, file: &str, source: &str) -> String {
    let expander = Expander::new(project.root(), &profile(), &[], &Defines::default());
    expander
        .expand(&project.id(file), source, Language::TypeScript)
        .unwrap()
        .unwrap()
}

#[test]
fn a_glob_becomes_imports_keyed_as_the_pattern_is_written() {
    let project = Project::new(&[
        ("src/main.ts", ""),
        ("src/pages/a.ts", ""),
        ("src/pages/deep/b.ts", ""),
        ("src/pages/skip.test.ts", ""),
        ("src/pages/node_modules/c.ts", ""),
    ]);
    let source =
        "const pages = import.meta.glob<Page>([\n  './pages/**/*.ts',\n  '!./**/*.test.ts'\n]);";
    let code = expanded(&project, "src/main.ts", source);
    let expected = "const pages = ({\"./pages/a.ts\": () => import(\"./pages/a.ts\"), \
                    \"./pages/deep/b.ts\": () => import(\"./pages/deep/b.ts\")}\n\n\n);";
    assert_eq!(code, expected);
}

#[test]
fn eager_globs_import_at_the_top_and_take_the_named_export() {
    let project = Project::new(&[("src/main.ts", ""), ("icons/a.svg", "")]);
    let source =
        "import.meta.glob('/icons/*.svg', { eager: true, query: '?raw', import: 'default' })";
    let code = expanded(&project, "src/main.ts", source);
    let expected = "import * as __hot_glob_0_0 from \"/icons/a.svg?raw\";\
                    ({\"/icons/a.svg\": __hot_glob_0_0[\"default\"]})";
    assert_eq!(code, expected);
    let outside = expanded(&project, "src/main.ts", "import.meta.glob('../icons/*')");
    assert!(outside.contains("\"../icons/a.svg\""), "{outside}");
}

#[test]
fn the_environment_holds_the_mode_and_only_prefixed_variables() {
    let project = Project::new(&[
        ("main.ts", ""),
        (".env", "VITE_NAME=base\nSECRET=hidden\nVITE_KEPT=1"),
        (".env.development", "VITE_NAME=dev"),
    ]);
    let code = expanded(&project, "main.ts", "import.meta.env.VITE_NAME");
    for part in [
        "\"VITE_NAME\":\"dev\"",
        "\"VITE_KEPT\":\"1\"",
        "\"DEV\":true",
    ] {
        assert!(code.contains(part), "{code}");
    }
    assert!(code.ends_with("}).VITE_NAME"), "{code}");
    assert!(!code.contains("SECRET"), "{code}");
}

#[test]
fn what_is_not_literal_is_an_error() {
    let project = Project::new(&[("main.ts", "")]);
    let expander = Expander::new(project.root(), &profile(), &[], &Defines::default());
    for source in ["import.meta.glob(pattern)", "import.meta.glob('pages/*')"] {
        let result = expander.expand(&project.id("main.ts"), source, Language::TypeScript);
        assert!(result.is_err(), "{source}");
    }
}

#[test]
fn an_aliased_glob_is_keyed_from_the_root_and_imported_by_its_path() {
    let project = Project::new(&[
        ("src/main.ts", ""),
        ("src/lib/a.ts", ""),
        ("src/lib/b.test.ts", ""),
    ]);
    let aliases = [("@".to_owned(), project.root().join("src"))];
    let expander = Expander::new(project.root(), &profile(), &aliases, &Defines::default());
    let source = "import.meta.glob(['@/lib/*.ts', '!@/lib/*.test.ts'])";
    let code = expander
        .expand(&project.id("src/main.ts"), source, Language::TypeScript)
        .unwrap()
        .unwrap();
    let file = project.id("src/lib/a.ts");
    let expected = format!(
        "({{\"/src/lib/a.ts\": () => import(\"{}\")}})",
        file.as_str()
    );
    assert_eq!(code, expected);
    // `@x` is no use of the alias `@`
    let other = expander.expand(
        &project.id("src/main.ts"),
        "import.meta.glob('@x/*')",
        Language::TypeScript,
    );
    assert!(other.is_err());
}

#[test]
fn a_defined_env_variable_is_left_for_the_define() {
    let project = Project::new(&[("main.ts", "")]);
    let defines = Defines::new(&[define("import.meta.env.FLAG=true").unwrap()]).unwrap();
    let expander = Expander::new(project.root(), &profile(), &[], &defines);
    let source = "const a = import.meta.env.FLAG; const b = import.meta.env.MODE;";
    let code = expander
        .expand(&project.id("main.ts"), source, Language::TypeScript)
        .unwrap()
        .unwrap();
    assert!(code.contains("import.meta.env.FLAG"), "{code}");
    assert!(!code.contains("import.meta.env.MODE"), "{code}");
}
