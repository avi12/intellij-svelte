//! A dependency added or installed again while the server runs.

use std::collections::BTreeSet;

use crate::files::store::fixture::Project;
use crate::files::watch::Batch;
use crate::session::tests::{applied, change, fetch, last, started};

#[test]
fn a_dependency_installed_while_running_resolves_once_the_lockfile_is_written() {
    let project = Project::new(&[
        ("main.ts", "import \"./a.ts\";"),
        ("a.ts", "import.meta.hot.accept();"),
    ]);
    let mut session = started(&project);
    fetch(&mut session, project.id("main.ts"));
    fetch(&mut session, project.id("a.ts"));
    applied(&mut session, true);
    // The import is saved ahead of the install, so it does not resolve yet
    project.write("a.ts", "import \"added\";");
    change(&mut session, &project, "a.ts");
    applied(&mut session, false);

    project.write(
        "node_modules/added/package.json",
        "{\"name\":\"added\",\"type\":\"module\",\"main\":\"index.js\"}",
    );
    project.write("node_modules/added/index.js", "export const a = 1;");
    project.write("bun.lock", "{}");
    let batch = Batch {
        paths: BTreeSet::from([project.root().join("bun.lock")]),
        is_structural: true,
    };
    session.change(&batch).unwrap();

    let code = last(&session)["modules"].to_string();
    assert!(code.contains("node_modules/added/index.js"), "{code}");
}

/// A package whose entry file is named by its version, as an upgrade that moves its `main` is.
fn installed(project: &Project, version: &str) {
    let manifest = format!(
        "{{\"name\":\"added\",\"version\":\"{version}.0.0\",\"type\":\"module\",\"main\":\"index{version}.js\"}}"
    );
    project.write("node_modules/added/package.json", &manifest);
    project.write(
        &format!("node_modules/added/index{version}.js"),
        &format!("export const a = {version};"),
    );
    project.write("bun.lock", "{}");
}

fn lockfile_written(session: &mut crate::session::tests::Served, project: &Project) {
    let batch = Batch {
        paths: BTreeSet::from([project.root().join("bun.lock")]),
        is_structural: true,
    };
    session.change(&batch).unwrap();
}

#[test]
fn a_dependency_upgraded_while_running_is_taken_by_the_module_that_imports_it() {
    let project = Project::new(&[
        ("main.ts", "import \"./a.ts\";"),
        ("a.ts", "import.meta.hot.accept(); import \"added\";"),
    ]);
    installed(&project, "1");
    let mut session = started(&project);
    fetch(&mut session, project.id("main.ts"));
    fetch(&mut session, project.id("a.ts"));
    applied(&mut session, true);

    installed(&project, "2");
    lockfile_written(&mut session, &project);

    let sent = last(&session);
    assert!(
        matches!(sent["type"].as_str(), Some("update" | "restart")),
        "{sent}"
    );
    assert!(sent.to_string().contains("a.ts"), "{sent}");
}

#[test]
fn a_dependency_removed_with_its_import_is_taken_live() {
    let project = Project::new(&[
        ("main.ts", "import \"./a.ts\";"),
        ("a.ts", "import.meta.hot.accept(); import \"added\";"),
    ]);
    installed(&project, "1");
    let mut session = started(&project);
    fetch(&mut session, project.id("main.ts"));
    fetch(&mut session, project.id("a.ts"));
    applied(&mut session, true);

    project.write("a.ts", "import.meta.hot.accept();");
    std::fs::remove_dir_all(project.root().join("node_modules/added")).unwrap();
    change(&mut session, &project, "a.ts");
    lockfile_written(&mut session, &project);

    let sent = last(&session);
    assert!(
        matches!(sent["type"].as_str(), Some("update" | "restart")),
        "{sent}"
    );
    assert_ne!(sent["type"], "failed", "{sent}");
}

/// Links `node_modules/<name>` to `target`, as `bun link` does.
fn linked(project: &Project, name: &str, target: &std::path::Path) {
    let link = project.root().join("node_modules").join(name);
    std::fs::create_dir_all(link.parent().unwrap()).unwrap();
    #[cfg(windows)]
    {
        let status = std::process::Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .arg(&link)
            .arg(target)
            .output()
            .unwrap()
            .status;
        assert!(status.success());
    }
    #[cfg(unix)]
    std::os::unix::fs::symlink(target, &link).unwrap();
}

#[test]
fn a_linked_framework_rebuilt_in_place_updates_the_module_that_imports_it() {
    let framework = Project::new(&[
        (
            "package.json",
            "{\"name\":\"fw\",\"type\":\"module\",\"exports\":{\".\":{\"svelte\":\"./dist/index.js\",\"default\":\"./dist/index.js\"}}}",
        ),
        ("dist/index.js", "export const a = 1;"),
    ]);
    let project = Project::new(&[
        ("main.ts", "import \"./a.ts\";"),
        (
            "a.ts",
            "import.meta.hot.accept(); import { a } from \"fw\"; console.log(a);",
        ),
    ]);
    linked(&project, "fw", framework.root());
    let mut session = started(&project);
    fetch(&mut session, project.id("main.ts"));
    fetch(&mut session, project.id("a.ts"));
    fetch(&mut session, framework.id("dist/index.js"));
    let accepts = crate::protocol::FromHost::Accepts {
        id: project.id("a.ts"),
        dependency: None,
    };
    session.receive(accepts).unwrap();
    applied(&mut session, true);

    framework.write("dist/index.js", "export const a = 2;");
    let batch = Batch {
        paths: BTreeSet::from([framework.root().join("dist")]),
        is_structural: true,
    };
    session.change(&batch).unwrap();

    let sent = last(&session);
    assert_eq!(sent["type"], "update", "{sent}");
    assert!(sent.to_string().contains("dist/index.js"), "{sent}");
}
