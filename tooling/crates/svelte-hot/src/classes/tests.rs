use hot_core::ModuleId;
use oxc::allocator::Allocator;
use oxc::parser::Parser;
use oxc::span::SourceType;

use crate::classes::{finish_module, reachable_classes, CLASSES_KEY};

const MODULE_ID: &str = "file:///C:/todo/watcher.ts";

/// The rewrite of a source, which must still be a module.
fn rewritten(source: &str) -> String {
    let code = reachable_classes(source, MODULE_ID).unwrap_or_default();
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, &code, SourceType::mjs()).parse();
    assert!(!code.is_empty() && parsed.diagnostics.is_empty(), "{code}");
    code
}

fn assert_has(code: &str, parts: &[&str]) {
    for part in parts {
        assert!(code.contains(part), "no {part} in:\n{code}");
    }
}

#[test]
fn private_names_become_symbols_in_declarations_and_uses() {
    let code =
        rewritten("export class A { #a = 1\n #m() { return #a in this && this?.#a + this.#a } }");
    assert_has(
        &code,
        &[
            r#"const $$private$A$a = Symbol.for("file:///C:/todo/watcher.ts#A#a");"#,
            ";[$$private$A$a] = $$classes.field(this, ",
            r##""#Symbol.for(\"file:///C:/todo/watcher.ts#A#a\")""##,
            ";[$$private$A$m]()",
            "$$private$A$a in this",
            "this?.[$$private$A$a] + this[$$private$A$a]",
        ],
    );
    assert!(!code.contains("this.#"), "{code}");
}

#[test]
fn a_class_without_a_constructor_gets_one_that_says_an_instance_is_made() {
    let plain = rewritten("class A { static made = 0 }");
    assert_has(
        &plain,
        &[
            r#";constructor() { ;$$classes.made(this, "file:///C:/todo/watcher.ts#A", arguments); }"#,
            r#"{ units: [], statics: [["made","#,
        ],
    );
    let child = rewritten("const B = class extends A {};");
    assert_has(
        &child,
        &[";constructor() { super(...arguments);;$$classes.made("],
    );
}

#[test]
fn each_statement_after_super_is_a_unit_that_can_run_again() {
    let code = rewritten(
        "export default class A extends B { constructor(a, ...b) { super(); this.a = a; this.a = a; const c = 1; use(c) } }",
    );
    assert_has(
        &code,
        &[
            "super(); ;$$classes.run(this, ",
            "] = function (a, ...b) {\nthis.a = a;\n};",
            "] = function (a, ...b) {\nconst c = 1; use(c)\n};",
            // The same text twice is two units
            r#"-1","a"]"#,
        ],
    );
}

#[test]
fn what_mentions_a_name_declared_later_runs_with_its_declaration() {
    for (body, together) in [
        (
            "this.a = 1; this.f = () => c; const { c } = make()",
            "this.f = () => c; const { c } = make()",
        ),
        (
            "this.a = 1; go(); function go() {}",
            "go(); function go() {}",
        ),
        (
            "this.a = 1; this.f = () => v; if (x) { var v = 2 }",
            "this.f = () => v; if (x) { var v = 2 }",
        ),
        (
            "this.a = 1; this.f = function () { return new K() }; class K {}",
            "this.f = function () { return new K() }; class K {}",
        ),
        (
            "this.a = 1; for (var i = 0; i < 1; i++) {} use(i)",
            "for (var i = 0; i < 1; i++) {} use(i)",
        ),
    ] {
        let code = rewritten(&format!("class A {{ constructor() {{ {body} }} }}"));
        assert_has(
            &code,
            &[
                "] = function () {\nthis.a = 1;\n};",
                &format!("] = function () {{\n{together}\n}};"),
            ],
        );
    }
}

#[test]
fn what_only_works_inside_the_constructor_is_not_marked() {
    for source in [
        "class A { constructor() { if (x) return; this.a = 1 } }",
        "class A extends B { constructor() { super(); super.go() } }",
        "class A extends B { constructor() { const f = () => c; super(f); const c = 1 } }",
        "class A extends B { constructor() { const a = 1; super(); this.a = a } }",
        "class A { constructor(a) { this.b = a; var a = 2 } }",
    ] {
        assert!(!rewritten(source).contains("$$classes.run("), "{source}");
    }
    let arrow = "class A { constructor() { this.f = () => { return 1 } } }";
    assert_has(&rewritten(arrow), &["$$classes.run("]);
}

#[test]
fn lines_stay_where_they_were_and_the_source_map_stays_last() {
    let map = "\n//# sourceMappingURL=data:application/json;base64,e30=";
    let source = format!("class A {{\n  n = \"é\"\n  constructor() {{\n    go()\n  }}\n}}{map}");
    let code = rewritten(&source);
    assert!(code.ends_with(map), "{code}");
    let line_of = |text: &str| text.lines().position(|line| line.contains("go()"));
    assert_eq!(line_of(&code), line_of(&source));
}

#[test]
fn a_module_with_no_class_at_its_top_or_no_sense_is_left_alone() {
    for source in [
        "export const a = 1;",
        "export const classes = [];",
        "export function f() { class A {} }",
        "export default class {}",
        "class {",
    ] {
        assert_eq!(reachable_classes(source, MODULE_ID), None, "{source}");
    }
}

#[test]
fn a_served_module_is_keyed_by_its_file_url() {
    let path = if cfg!(windows) {
        "C:/to do/a.ts"
    } else {
        "/to do/a.ts"
    };
    let id = ModuleId::from_path(path.as_ref()).unwrap();
    let code = finish_module(&id, "class A {}".to_owned());
    assert_has(&code, &["to%20do/a.ts#A"]);
}

#[test]
fn the_registry_is_found_where_the_runtime_puts_it() {
    let contract = include_str!("../../../../../src/dev/native/classes/contract.ts");
    assert_has(contract, &[&format!("CLASSES_KEY = \"{CLASSES_KEY}\"")]);
}

#[test]
fn a_field_with_any_kind_of_name_is_made_again_where_it_is_missing() {
    let code = rewritten(
        "const key = \"k\"; class Named { \"a b\" = 1; 2 = 2; [key + 1] = 3; [Symbol.for(\"s\")] = 4; }",
    );
    assert_has(
        &code,
        &[
            "const $$key = \"a b\";\nif (!($$key in this)) this[$$key] = 1;",
            "const $$key = 2;\nif (!($$key in this)) this[$$key] = 2;",
            "const $$key = key + 1;\nif (!($$key in this)) this[$$key] = 3;",
            "const $$key = Symbol.for(\"s\");\nif (!($$key in this)) this[$$key] = 4;",
        ],
    );
}

/// How many digits the hash of a unit or a static field has.
const HASH_LENGTH: usize = 12;

#[test]
fn a_static_field_follows_the_static_block_that_names_it() {
    let shape = |word: &str| {
        let code = rewritten(&format!(
            "class Kept {{ static word = \"{word}\"; static set; static #own = 1; static other = 2; static {{ this.set = Kept.word; Kept.#own += 1; }} }}"
        ));
        let start = code.find("statics: ").unwrap();
        let statics = code[start..].split("] }").next().unwrap().to_owned();
        assert!(statics.contains("#Symbol.for"), "{statics}");
        statics
    };
    let (before, after) = (shape("old"), shape("new"));
    let hashes = |text: &str| -> Vec<String> {
        text.split('"')
            .filter(|part| {
                part.len() == HASH_LENGTH && part.chars().all(|digit| digit.is_ascii_hexdigit())
            })
            .map(str::to_owned)
            .collect()
    };
    let (before, after) = (hashes(&before), hashes(&after));
    assert_eq!((before.len(), after.len()), (4, 4));
    assert_ne!(before[0], after[0]);
    assert_ne!(before[1], after[1]);
    assert_ne!(before[2], after[2]);
    assert_eq!(before[3], after[3]);
}

#[test]
fn a_class_that_locks_its_instances_keeps_its_private_fields() {
    let source = "class Point { #far; constructor() { Object.freeze(this); } far() { return (this.#far ??= 1); } }";
    assert!(reachable_classes(source, "m").is_none());
}
