//! Every kind of edit a plugin's module graph can take, for each file type that carries a plugin's code:
//! the server answers with an `update` or an in-process `restart` of the changed chain, never a failure and
//! never anything that would end the running process.

use std::collections::BTreeSet;

use serde_json::Value;

use crate::config::ModuleFormat;
use crate::files::store::fixture::Project;
use crate::files::watch::Batch;
use crate::protocol::FromHost;
use crate::session::tests::{applied, change, compiled, fetch, last, started_in, Served};

/// The file types whose edits are compiled or read the same way: a script, a component and a rune module.
/// More compile requests than a fixture of a few files can make.
const MAX_COMPILES: u32 = 20;
const EXTENSIONS: [&str; 3] = ["ts", "svelte", "svelte.ts"];

/// Every edit is proven in both shapes the server can serve: ES modules, and the function format.
fn formats() -> impl Iterator<Item = (ModuleFormat, &'static str)> {
    ModuleFormat::ALL.into_iter().flat_map(|format| {
        EXTENSIONS
            .into_iter()
            .map(move |extension| (format, extension))
    })
}

fn change_all(session: &mut Served, project: &Project, files: &[&str]) {
    let paths = files
        .iter()
        .map(|file| project.root().join(file))
        .collect::<BTreeSet<_>>();
    let batch = Batch {
        paths,
        is_structural: true,
    };
    session.change(&batch).unwrap();
}

/// Answers every compile the last message asks for, until the server sends something else.
fn settle(session: &mut Served) -> Value {
    let mut rounds = 0;
    loop {
        let sent = last(session);
        let is_compiling = sent["type"] == "compile";
        if !is_compiling {
            return sent;
        }
        let request = sent["requestId"].as_u64().unwrap();
        compiled(session, request);
        rounds += 1;
        let is_endless = rounds >= MAX_COMPILES;
        assert!(!is_endless, "the compiler is asked without end");
    }
}

fn is_live(sent: &Value) -> bool {
    matches!(sent["type"].as_str(), Some("update" | "restart"))
}

/// A running plugin: `main` imports `mod` and `kept`; `mod` accepts its own updates when `is_accepting`.
fn running(format: ModuleFormat, extension: &str, is_accepting: bool) -> (Project, Served, String) {
    let module = format!("mod.{extension}");
    let source = format!("import \"./{module}\"; import \"./kept.ts\";");
    let is_component = extension == "svelte";
    let body = if is_component {
        "<p>1</p>"
    } else {
        "export const a = 1;"
    };
    let project = Project::new(&[
        ("main.ts", source.as_str()),
        (module.as_str(), body),
        ("kept.ts", "export const k = 1;"),
    ]);
    let mut session = started_in(&project, format);
    for file in ["main.ts", module.as_str(), "kept.ts"] {
        fetch(&mut session, project.id(file));
    }
    settle(&mut session);
    if is_accepting {
        let accepts = FromHost::Accepts {
            id: project.id(&module),
            dependency: None,
        };
        session.receive(accepts).unwrap();
    }
    applied(&mut session, true);
    (project, session, module)
}

fn body_of(extension: &str, version: u32) -> String {
    let is_component = extension == "svelte";
    if is_component {
        format!("<p>{version}</p>")
    } else {
        format!("export const a = {version};")
    }
}

#[test]
fn a_body_edit_of_a_module_that_accepts_updates_swaps_only_it() {
    for (format, extension) in formats() {
        let (project, mut session, module) = running(format, extension, true);
        project.write(&module, &body_of(extension, 2));
        change(&mut session, &project, &module);
        let sent = settle(&mut session);
        assert_eq!(sent["type"], "update", "{extension}: {sent}");
        let touched = sent["modules"].to_string();
        assert!(
            touched.contains(project.id(&module).as_str()),
            "{extension}: {sent}"
        );
        assert!(!touched.contains("kept.ts"), "{extension}: {sent}");
    }
}

#[test]
fn a_body_edit_that_reaches_the_entry_runs_the_chain_again_in_the_process() {
    for (format, extension) in formats() {
        let (project, mut session, module) = running(format, extension, false);
        project.write(&module, &body_of(extension, 2));
        change(&mut session, &project, &module);
        let sent = settle(&mut session);
        assert_eq!(sent["type"], "restart", "{extension}: {sent}");
        let invalidated = sent["invalidated"].to_string();
        assert!(invalidated.contains(&module), "{extension}: {sent}");
        assert!(!invalidated.contains("kept.ts"), "{extension}: {sent}");
    }
}

#[test]
fn a_file_added_and_imported_is_taken_live() {
    for (format, extension) in formats() {
        let (project, mut session, module) = running(format, extension, false);
        let added = format!("added.{extension}");
        project.write(&added, &body_of(extension, 1));
        let source = format!("import \"./{module}\"; import \"./kept.ts\"; import \"./{added}\";");
        project.write("main.ts", &source);
        change_all(&mut session, &project, &["main.ts", added.as_str()]);
        let sent = settle(&mut session);
        assert!(is_live(&sent), "{extension}: {sent}");
    }
}

#[test]
fn a_file_removed_with_its_import_is_taken_live() {
    for (format, extension) in formats() {
        let (project, mut session, module) = running(format, extension, false);
        project.write("main.ts", "import \"./kept.ts\";");
        std::fs::remove_file(project.root().join(&module)).unwrap();
        change_all(&mut session, &project, &["main.ts", module.as_str()]);
        let sent = settle(&mut session);
        assert!(is_live(&sent), "{extension}: {sent}");
    }
}

#[test]
fn a_file_renamed_with_its_import_is_taken_live() {
    for (format, extension) in formats() {
        let (project, mut session, module) = running(format, extension, false);
        let renamed = format!("renamed.{extension}");
        project.write(&renamed, &body_of(extension, 1));
        std::fs::remove_file(project.root().join(&module)).unwrap();
        let source = format!("import \"./{renamed}\"; import \"./kept.ts\";");
        project.write("main.ts", &source);
        change_all(
            &mut session,
            &project,
            &["main.ts", module.as_str(), renamed.as_str()],
        );
        let sent = settle(&mut session);
        assert!(is_live(&sent), "{extension}: {sent}");
        assert!(!sent.to_string().contains("failed"), "{extension}: {sent}");
    }
}

/// A file written, or removed when it has no text.
type Edit = (String, Option<String>);

/// How many edits the project's record of applied edits holds.
fn recorded(project: &Project) -> usize {
    problem_feed::read_recent(project.root()).len()
}

/// Every edit that is taken live is told to the host, and once the host has applied it, it is
/// recorded: what the person or agent reads in `status` names it.
#[test]
fn every_kind_of_edit_is_recorded_once_it_is_applied() {
    for (format, extension) in formats() {
        let (project, session, module) = running(format, extension, false);
        let mut session = session.reporting(project.root().to_path_buf());
        let added = format!("added.{extension}");
        let renamed = format!("renamed.{extension}");
        let edits: [(&str, Vec<Edit>); 4] = [
            ("body", vec![(module.clone(), Some(body_of(extension, 2)))]),
            (
                "added",
                vec![
                    (added.clone(), Some(body_of(extension, 1))),
                    (
                        "main.ts".to_owned(),
                        Some(format!(
                            "import \"./{module}\"; import \"./kept.ts\"; import \"./{added}\";"
                        )),
                    ),
                ],
            ),
            (
                "renamed",
                vec![
                    (added.clone(), None),
                    (renamed.clone(), Some(body_of(extension, 1))),
                    (
                        "main.ts".to_owned(),
                        Some(format!(
                            "import \"./{module}\"; import \"./kept.ts\"; import \"./{renamed}\";"
                        )),
                    ),
                ],
            ),
            (
                "removed",
                vec![
                    (renamed.clone(), None),
                    (
                        "main.ts".to_owned(),
                        Some(format!("import \"./{module}\"; import \"./kept.ts\";")),
                    ),
                ],
            ),
        ];
        for (name, files) in edits {
            let before = recorded(&project);
            for (file, content) in &files {
                match content {
                    Some(text) => project.write(file, text),
                    None => std::fs::remove_file(project.root().join(file)).unwrap(),
                }
            }
            let names: Vec<&str> = files.iter().map(|(file, _)| file.as_str()).collect();
            change_all(&mut session, &project, &names);
            let sent = settle(&mut session);
            assert!(is_live(&sent), "{extension} {name}: {sent}");
            applied(&mut session, true);
            assert_eq!(recorded(&project), before + 1, "{extension} {name}");
        }
    }
}
