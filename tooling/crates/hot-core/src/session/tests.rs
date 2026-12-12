use std::collections::BTreeSet;

use serde_json::Value;

use crate::config::ModuleFormat;
use crate::error::Result;
use crate::files::store::fixture::Project;
use crate::files::store::ModuleStore;
use crate::files::watch::Batch;
use crate::module_id::ModuleId;
use crate::protocol::{AdoptedModule, FromHost, RequestId, ToHost};
use crate::session::{Outbox, Session};

mod dependencies;
mod matrix;
mod removed;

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
    started_in(project, ModuleFormat::default())
}

/// A session that serves modules in `format`.
fn started_in(project: &Project, format: ModuleFormat) -> Served {
    let mut config = project.config();
    config.module_format = format;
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
        inputs: Vec::new(),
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
fn a_removed_file_of_the_entry_waits_for_the_entry_to_be_written_again() {
    let (project, mut session) = accepting();
    applied(&mut session, true);
    let sent = session.host.0.len();
    std::fs::remove_file(project.root().join("format.ts")).unwrap();
    change(&mut session, &project, "format.ts");
    assert_eq!(session.host.0.len(), sent);
    project.write("main.ts", "export const b = 1;");
    change(&mut session, &project, "main.ts");
    let update = last(&session);
    let id = project.id("main.ts").to_string();
    assert_eq!(update["modules"][0]["id"], id.as_str(), "{update}");
    // Its folder changing later does not bring the removed file back
    applied(&mut session, true);
    let sent = session.host.0.len();
    change(&mut session, &project, "");
    assert_eq!(session.host.0.len(), sent);
}

#[test]
fn what_an_update_failed_to_run_is_sent_again_with_the_next_change() {
    let (project, mut session) = accepting();
    applied(&mut session, true);
    project.write("format.ts", "export const a = 2;");
    change(&mut session, &project, "format.ts");
    applied(&mut session, false);
    project.write("main.ts", "import \"./format\"; export const b = 1;");
    change(&mut session, &project, "main.ts");
    let sent = last(&session);
    let invalidated = sent["invalidated"].as_array().unwrap();
    for name in ["main.ts", "format.ts"] {
        let id = project.id(name).to_string();
        assert!(
            invalidated.iter().any(|value| value == id.as_str()),
            "{sent}"
        );
    }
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
fn a_broken_run_keeps_the_modules_the_change_does_not_touch() {
    let project = Project::new(&[
        ("main.ts", "import './a.ts'; import './kept.ts';"),
        ("a.ts", "export const a = 1;"),
        ("kept.ts", "export const b = 1;"),
    ]);
    let mut session = started(&project);
    for file in ["main.ts", "a.ts", "kept.ts"] {
        fetch(&mut session, project.id(file));
    }
    applied(&mut session, true);
    session.receive(FromHost::Broken).unwrap();
    project.write("a.ts", "export const a = 2;");
    change(&mut session, &project, "a.ts");
    let sent = last(&session);
    assert_eq!(sent["type"], "restart");
    let invalidated = sent["invalidated"].to_string();
    assert!(invalidated.contains("a.ts"), "{sent}");
    assert!(invalidated.contains("main.ts"), "{sent}");
    assert!(!invalidated.contains("kept.ts"), "{sent}");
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
fn a_component_the_compiler_never_answered_for_is_built_again_at_the_next_change() {
    let project = Project::new(&[("main.ts", "import \"./a.svelte\";"), ("a.svelte", "1")]);
    let mut session = started(&project);
    fetch(&mut session, project.id("main.ts"));
    fetch(&mut session, project.id("a.svelte"));
    compiled(&mut session, 1);
    applied(&mut session, true);
    project.write("a.svelte", "2");
    change(&mut session, &project, "a.svelte");
    let deadline = session.compile_deadline().unwrap();
    session.expire_compiles(deadline).unwrap();
    applied(&mut session, true);
    // A touch: the file reads the same, but its code was never made
    change(&mut session, &project, "a.svelte");
    let asked = last(&session);
    assert_eq!(asked["type"], "compile", "{asked}");
    assert_eq!(asked["id"], project.id("a.svelte").as_str());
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

/// A second server of the same project, told what the first one's host runs.
fn taken_over(project: &Project, entry_code: &str, format_code: &str) -> Served {
    let config = project.config();
    let store = ModuleStore::new(&config);
    let mut session = Session::new(config.entry, store, Recorded::default());
    let held = |name: &str, code: String, is_self_accepting| AdoptedModule {
        id: project.id(name),
        code,
        is_self_accepting,
        accepted_dependencies: Vec::new(),
    };
    let modules = vec![
        held("main.ts", entry_code.to_owned(), false),
        held("format.ts", format_code.to_owned(), true),
    ];
    session.receive(FromHost::Adopt { modules }).unwrap();
    session
}

#[test]
fn a_takeover_runs_nothing_again_but_what_differs() {
    let (project, first) = accepting();
    let sent = |name: &str| {
        let id = project.id(name);
        let message = first.host.0.iter().find_map(|line| {
            let message: Value = serde_json::from_str(line).unwrap();
            let is_module = message["type"] == "module" && message["id"] == id.as_str();
            is_module.then_some(message)
        });
        message.unwrap()["code"].as_str().unwrap().to_owned()
    };
    let (entry, running) = (sent("main.ts"), sent("format.ts"));

    let stale = taken_over(&project, &entry, "export const a = 0;");
    let update = last(&stale);
    assert_eq!(update["type"], "update");
    assert_eq!(
        update["boundaries"][0]["id"],
        project.id("format.ts").as_str()
    );

    let mut current = taken_over(&project, &entry, &running);
    let is_restarting = current.host.0.iter().any(|line| line.contains("restart"));
    assert!(!is_restarting);
    project.write("format.ts", "export const a = 2;");
    change(&mut current, &project, "format.ts");
    assert_eq!(last(&current)["type"], "update");
}

#[test]
fn an_edit_of_an_input_compiles_its_module_again_and_a_touch_does_nothing() {
    let project = Project::new(&[
        ("main.ts", "import \"./a.svelte\";"),
        ("a.svelte", ""),
        ("data.txt", "1"),
    ]);
    let mut session = started(&project);
    fetch(&mut session, project.id("main.ts"));
    fetch(&mut session, project.id("a.svelte"));
    let built = FromHost::Compiled {
        request_id: RequestId(1),
        code: "export default 1;".to_owned(),
        inputs: vec![project.id("data.txt")],
    };
    session.receive(built).unwrap();
    applied(&mut session, true);
    change(&mut session, &project, "data.txt");
    assert!(!session.is_busy());
    project.write("data.txt", "2");
    change(&mut session, &project, "data.txt");
    assert_eq!(last(&session)["type"], "compile");
    assert_eq!(last(&session)["id"], project.id("a.svelte").as_str());
}

#[test]
fn a_removed_file_of_a_globbing_entry_is_taken_out_though_the_entry_reads_the_same() {
    let project = Project::new(&[
        (
            "main.ts",
            "export const all = import.meta.glob(\"./entries/*.ts\");",
        ),
        ("entries/side.ts", "export const a = 1;"),
    ]);
    let mut session = started(&project);
    for name in ["main.ts", "entries/side.ts"] {
        fetch(&mut session, project.id(name));
    }
    let sent = session.host.0.len();
    std::fs::remove_file(project.root().join("entries/side.ts")).unwrap();
    let batch = Batch {
        paths: BTreeSet::from([project.root().join("entries/side.ts")]),
        is_structural: true,
    };
    session.change(&batch).unwrap();
    assert!(session.host.0.len() > sent, "nothing was sent");
}

#[test]
fn remapped_paths_update_their_importers_and_the_new_folder_is_watched() {
    let outside = Project::new(&[("value.ts", "export const a = 2;")]);
    let paths = |folder: &str| {
        format!("{{\"compilerOptions\":{{\"paths\":{{\"@x/*\":[\"{folder}/*\"]}}}}}}")
    };
    let project = Project::new(&[
        ("tsconfig.json", &paths("./a")),
        ("main.ts", "export { a } from \"@x/value\";"),
        ("a/value.ts", "export const a = 1;"),
    ]);
    let mut session = started(&project);
    fetch(&mut session, project.id("main.ts"));
    applied(&mut session, true);
    session.take_uncovered();
    let remapped = outside.id("").to_string();
    project.write("tsconfig.json", &paths(remapped.trim_end_matches('/')));
    let batch = Batch {
        paths: BTreeSet::from([project.root().join("tsconfig.json")]),
        is_structural: true,
    };
    session.change(&batch).unwrap();
    let target = outside.id("value.ts");
    let code = last(&session)["modules"][0]["code"].to_string();
    assert!(code.contains(target.as_str()), "{code}");
    assert!(session.take_uncovered().contains(&target));
}

#[test]
fn a_removed_file_is_answered_for_by_the_module_that_imported_it() {
    let (project, mut session) = accepting();
    project.write("format.ts", "import \"./helper\";");
    project.write("helper.ts", "export const a = 1;");
    change(&mut session, &project, "format.ts");
    fetch(&mut session, project.id("helper.ts"));
    applied(&mut session, true);
    std::fs::remove_file(project.root().join("helper.ts")).unwrap();
    // A removal is structural: the watcher says so, and the imports are resolved again
    let batch = Batch {
        paths: BTreeSet::from([project.root().join("helper.ts")]),
        is_structural: true,
    };
    session.change(&batch).unwrap();
    // The removed file is never asked for: its importer is, and no longer has code to send
    let sent = last(&session);
    let importer = project.id("format.ts").to_string();
    let invalidated = sent["invalidated"].as_array().unwrap();
    assert!(
        invalidated.iter().any(|id| id == importer.as_str()),
        "{sent}"
    );
    assert!(!sent.to_string().contains("helper"), "{sent}");
}

#[test]
fn a_module_whose_dependency_is_new_runs_again_though_it_reads_the_same() {
    let (project, mut session) = accepting();
    applied(&mut session, true);
    let id = project.id("format.ts");
    let changed = FromHost::Changed {
        ids: vec![id.clone()],
    };
    session.receive(changed).unwrap();
    let sent = last(&session);
    assert_eq!(sent["type"], "update");
    assert_eq!(sent["boundaries"][0]["acceptedBy"], id.to_string().as_str());
    assert_eq!(sent["modules"][0]["id"], id.to_string().as_str());
}
