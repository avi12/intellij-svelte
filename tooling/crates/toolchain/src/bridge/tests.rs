use crate::bridge::project::{generate, Bridge, Request};
use crate::bridge::select::{select_classes, Covered, Selection};
use crate::bridge::style::ImportStyle;
use crate::metadata::Model;

fn model() -> Model {
    serde_json::from_str(include_str!("../../fixtures/bridge/model.json")).unwrap()
}

fn typings(model: &Model, selection: Selection<'_>) -> Bridge {
    generate(&Request {
        model,
        covered: &select_classes(model, selection),
        external: &Covered::new(),
        style: ImportStyle::Package,
        is_overload_pinned: true,
    })
    .unwrap()
}

const EVERY_CLASS: Selection<'static> = Selection {
    packages: &["com.x.*"],
    classes: &[],
};

fn sorted_files(bridge: &Bridge) -> Vec<&str> {
    let mut files: Vec<&str> = bridge.files.keys().map(String::as_str).collect();
    files.sort_unstable();
    files
}

#[test]
fn only_the_selected_packages_are_typed_with_internal_classes_left_out_and_enums_as_names() {
    let bridge = typings(&model(), EVERY_CLASS);
    assert_eq!(
        sorted_files(&bridge),
        [
            "com/x/Base.ts",
            "com/x/Child.ts",
            "com/x/File.ts",
            "com/x/OpenListener.ts",
            "com/x/Project.ts",
            "index.ts"
        ]
    );
    assert_eq!(bridge.class_count, 5);
}

#[test]
fn a_class_named_exactly_pulls_in_the_supertypes_it_extends() {
    let selection = Selection {
        packages: &[],
        classes: &["com.x.Child"],
    };
    assert_eq!(
        sorted_files(&typings(&model(), selection)),
        ["com/x/Base.ts", "com/x/Child.ts", "index.ts"]
    );
}

#[test]
fn the_modules_are_what_the_golden_files_say() {
    let bridge = typings(&model(), EVERY_CLASS);
    let golden = [
        (
            "com/x/Project.ts",
            include_str!("../../fixtures/bridge/com_x_Project.ts.txt"),
        ),
        (
            "com/x/OpenListener.ts",
            include_str!("../../fixtures/bridge/com_x_OpenListener.ts.txt"),
        ),
        (
            "com/x/File.ts",
            include_str!("../../fixtures/bridge/com_x_File.ts.txt"),
        ),
        (
            "com/x/Child.ts",
            include_str!("../../fixtures/bridge/com_x_Child.ts.txt"),
        ),
        (
            "index.ts",
            include_str!("../../fixtures/bridge/index.ts.txt"),
        ),
    ];
    for (file, expected) in golden {
        assert_eq!(
            bridge.files.get(file).map(String::as_str),
            Some(expected),
            "{file}"
        );
    }
}

#[test]
fn typings_in_a_project_import_each_other_relatively_and_the_packages_through_its_exports() {
    let model = model();
    let in_project = |classes: &[&str], external: &Covered<'_>| {
        let selection = Selection {
            packages: &[],
            classes,
        };
        let covered = select_classes(&model, selection);
        let request = Request {
            model: &model,
            covered: &covered,
            external,
            style: ImportStyle::Project,
            is_overload_pinned: true,
        };
        generate(&request).unwrap()
    };
    let external = select_classes(
        &model,
        Selection {
            packages: &[],
            classes: &["com.x.File"],
        },
    );
    let bridge = in_project(&["com.x.Project"], &external);
    let project = bridge.files.get("com/x/Project.ts").unwrap();
    for line in [
        "import type { JavaObject } from \"intellij-svelte/bridge\";",
        "import { javaClass } from \"intellij-svelte/bridge\";",
        "import type { File } from \"intellij-svelte/bridge/types/com/x/File.js\";",
    ] {
        assert!(project.contains(line), "{line}");
    }

    let own = in_project(
        &["com.x.OpenListener", "com.x.Project", "com.x.File"],
        &Covered::new(),
    );
    let listener = own.files.get("com/x/OpenListener.ts").unwrap();
    assert!(listener.contains("import type { Project } from \"./Project.ts\";"));
}
