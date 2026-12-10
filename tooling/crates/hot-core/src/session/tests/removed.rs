use std::collections::BTreeSet;

use crate::files::watch::Batch;
use crate::protocol::FromHost;
use crate::session::tests::{applied, change, fetch, last, started};

#[test]
fn a_removed_module_is_not_imported_again_when_what_it_imported_changes() {
    let project = crate::files::store::fixture::Project::new(&[
        ("main.ts", "import \"./view\";"),
        ("view.ts", "import \"./helper\";"),
        ("list.ts", "import \"./helper\";"),
        ("helper.ts", "export const a = 1;"),
    ]);
    project.write("view.ts", "import \"./list\"; import \"./helper\";");
    let mut session = started(&project);
    for name in ["main.ts", "view.ts", "list.ts", "helper.ts"] {
        fetch(&mut session, project.id(name));
    }
    for name in ["view.ts", "list.ts"] {
        let accepts = FromHost::Accepts {
            id: project.id(name),
            dependency: None,
        };
        session.receive(accepts).unwrap();
    }
    applied(&mut session, true);
    project.write("view.ts", "import \"./helper\";");
    std::fs::remove_file(project.root().join("list.ts")).unwrap();
    let batch = Batch {
        paths: BTreeSet::from(["view.ts", "list.ts"].map(|name| project.root().join(name))),
        is_structural: true,
    };
    session.change(&batch).unwrap();
    applied(&mut session, true);

    project.write("helper.ts", "export const a = 2;");
    change(&mut session, &project, "helper.ts");
    let sent = last(&session);
    assert!(!sent.to_string().contains("list.ts"), "{sent}");
}
