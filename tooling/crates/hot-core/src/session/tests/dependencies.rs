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
