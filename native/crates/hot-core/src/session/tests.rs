use std::collections::BTreeSet;

use serde_json::Value;

use crate::error::Result;
use crate::files::store::fixture::Project;
use crate::files::store::ModuleStore;
use crate::files::watch::Batch;
use crate::module_id::ModuleId;
use crate::protocol::{FromHost, RequestId, ToHost};
use crate::session::{Outbox, Session};

#[derive(Default)]
struct Recorded(Vec<String>);

impl Outbox for Recorded {
    fn deliver(&mut self, message: &ToHost<'_>) -> Result<()> {
        self.0.push(serde_json::to_string(message)?);
        Ok(())
    }
}

type Served = Session<Recorded>;

fn started(project: &Project) -> Served {
    let config = project.config();
    let store = ModuleStore::new(&config);
    let mut session = Session::new(config.entry, store, Recorded::default());
    session.start().unwrap();
    session
}

fn fetch(session: &mut Served, id: ModuleId) {
    let message = FromHost::Fetch {
        request_id: RequestId(1),
        id,
    };
    session.receive(message).unwrap();
}

fn applied(session: &mut Served, is_ok: bool) {
    let message = FromHost::Applied {
        is_ok,
        message: None,
    };
    session.receive(message).unwrap();
}

fn compiled(session: &mut Served, request: u64) {
    let message = FromHost::Compiled {
        request_id: RequestId(request),
        code: format!("export default {request};"),
    };
    session.receive(message).unwrap();
}

fn change(session: &mut Served, project: &Project, file: &str) {
    let batch = Batch {
        paths: BTreeSet::from([project.root().join(file)]),
        is_structural: false,
    };
    session.change(&batch).unwrap();
}

fn last(session: &Served) -> Value {
    serde_json::from_str(session.host.0.last().unwrap()).unwrap()
}

/// An entry whose one import accepts its own updates.
fn accepting() -> (Project, Served) {
    let project = Project::new(&[
        ("main.ts", "import \"./format\";"),
        ("format.ts", "export const a = 1;"),
    ]);
    let mut session = started(&project);
    for name in ["main.ts", "format.ts"] {
        fetch(&mut session, project.id(name));
    }
    let accepts = FromHost::Accepts {
        id: project.id("format.ts"),
        dependency: None,
    };
    session.receive(accepts).unwrap();
    (project, session)
}

#[test]
fn an_edit_updates_the_accepting_module_and_a_touch_does_nothing() {
    let (project, mut session) = accepting();
    applied(&mut session, true);
    change(&mut session, &project, "format.ts");
    assert!(!session.is_busy());
    project.write("format.ts", "export const a = 2;");
    change(&mut session, &project, "format.ts");
    assert!(session.is_busy());
    let id = project.id("format.ts").to_string();
    let sent = last(&session);
    assert_eq!(sent["type"], "update");
    assert_eq!(sent["boundaries"][0]["acceptedBy"], id.as_str());
    assert_eq!(sent["modules"][0]["id"], id.as_str());
    let code = sent["modules"][0]["code"].as_str().unwrap();
    assert!(code.contains("a = 2"), "{code}");
}

#[test]
fn a_start_that_failed_or_a_broken_run_restarts_on_the_next_change() {
    for is_broken in [false, true] {
        let (project, mut session) = accepting();
        applied(&mut session, is_broken);
        if is_broken {
            session.receive(FromHost::Broken).unwrap();
        }
        project.write("format.ts", "export const a = 3;");
        change(&mut session, &project, "format.ts");
        assert_eq!(last(&session)["type"], "restart");
    }
}

#[test]
fn a_fetch_is_answered_when_the_compiler_is_and_fails_when_it_never_does() {
    let project = Project::new(&[("main.ts", ""), ("a.svelte", ""), ("b.svelte", "")]);
    let mut session = started(&project);
    fetch(&mut session, project.id("a.svelte"));
    fetch(&mut session, project.id("b.svelte"));
    assert_eq!(last(&session)["type"], "compile");
    compiled(&mut session, 2);
    assert_eq!(last(&session)["id"], project.id("b.svelte").as_str());
    let deadline = session.compile_deadline().unwrap();
    session.expire_compiles(deadline).unwrap();
    assert_eq!(last(&session)["type"], "failed");
    assert!(session.compile_deadline().is_none());
    assert!(session.is_busy());
    applied(&mut session, true);
    assert!(!session.is_busy());
    let sent = session.host.0.len();
    compiled(&mut session, 1);
    assert_eq!(session.host.0.len(), sent);
}

#[test]
fn an_update_waits_for_the_compiler_and_carries_what_it_made() {
    let project = Project::new(&[("main.ts", "import \"./a.svelte\";"), ("a.svelte", "1")]);
    let mut session = started(&project);
    fetch(&mut session, project.id("main.ts"));
    fetch(&mut session, project.id("a.svelte"));
    compiled(&mut session, 1);
    session
        .receive(FromHost::Accepts {
            id: project.id("a.svelte"),
            dependency: None,
        })
        .unwrap();
    applied(&mut session, true);
    project.write("a.svelte", "2");
    change(&mut session, &project, "a.svelte");
    assert_eq!(last(&session)["type"], "compile");
    assert!(session.is_busy());
    compiled(&mut session, 2);
    let sent = last(&session);
    assert_eq!(sent["type"], "update");
    assert_eq!(sent["modules"][0]["code"], "export default 2;");
}

#[test]
fn an_edited_json_file_is_taken_by_the_module_that_accepts_it() {
    let project = Project::new(&[
        ("main.ts", "import \"./catalog\";"),
        (
            "catalog.ts",
            "import data from \"./data.json\" with { type: \"json\" };
export default data;",
        ),
        ("data.json", "{ \"a\": 1 }"),
    ]);
    let mut session = started(&project);
    for name in ["main.ts", "catalog.ts", "data.json"] {
        fetch(&mut session, project.id(name));
    }
    compiled(&mut session, 1);
    let accepts = FromHost::Accepts {
        id: project.id("catalog.ts"),
        dependency: Some(project.id("data.json")),
    };
    session.receive(accepts).unwrap();
    applied(&mut session, true);
    project.write("data.json", "{ \"a\": 2 }");
    change(&mut session, &project, "data.json");
    compiled(&mut session, 2);
    let sent = last(&session);
    assert_eq!(sent["type"], "update", "{sent}");
}
