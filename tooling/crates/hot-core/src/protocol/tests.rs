use serde_json::Value;

use crate::files::graph::Boundary;
use crate::module_id::ModuleId;
use crate::protocol::{AdoptedModule, FromHost, PushedModule, RequestId, ToHost};

/// The examples the host's schemas are tested against too.
const EXAMPLES: &str = include_str!("../../tests/wire.json");

fn examples(direction: &str) -> Vec<Value> {
    let all: Value = serde_json::from_str(EXAMPLES).unwrap();
    all[direction].as_array().unwrap().clone()
}

fn id(name: &str) -> ModuleId {
    serde_json::from_value(name.into()).unwrap()
}

#[test]
fn the_server_spells_every_message_as_the_examples_do() {
    let (entry, module) = (id("C:/a/main.ts"), id("C:/a/format.ts"));
    let request_id = RequestId(1);
    let pushed = || {
        vec![PushedModule {
            id: &module,
            code: "export {};",
        }]
    };
    let boundaries = vec![Boundary {
        id: module.clone(),
        accepted_by: entry.clone(),
    }];
    let sent = [
        ToHost::Start { entry: &entry },
        ToHost::Module {
            request_id,
            id: &module,
            code: "export {};",
        },
        ToHost::Failed {
            request_id,
            message: "no".to_owned(),
        },
        ToHost::Compile {
            request_id,
            id: &module,
            source: "a",
        },
        ToHost::Update {
            boundaries,
            invalidated: vec![module.clone()],
            modules: pushed(),
        },
        ToHost::Synced { request_id },
        ToHost::Restart {
            invalidated: vec![module.clone()],
            modules: pushed(),
        },
    ];
    let spelled: Vec<Value> = sent
        .iter()
        .map(|message| serde_json::to_value(message).unwrap())
        .collect();
    assert_eq!(spelled, examples("toHost"));
}

#[test]
fn the_server_reads_every_example_of_the_host() {
    let (entry, module) = (id("C:/a/main.ts"), id("C:/a/format.ts"));
    let request_id = RequestId(1);
    let expected = [
        FromHost::Fetch {
            request_id,
            id: module.clone(),
        },
        FromHost::Compiled {
            request_id,
            code: "export {};".to_owned(),
            inputs: Vec::new(),
        },
        FromHost::CompileFailed {
            request_id,
            message: "no".to_owned(),
            inputs: Vec::new(),
        },
        FromHost::Accepts {
            id: module.clone(),
            dependency: None,
        },
        FromHost::Accepts {
            id: entry,
            dependency: Some(module.clone()),
        },
        FromHost::Applied {
            is_ok: true,
            message: None,
        },
        FromHost::Applied {
            is_ok: false,
            message: Some("no".to_owned()),
        },
        FromHost::Invalidate { id: module.clone() },
        FromHost::Changed {
            ids: vec![module.clone()],
        },
        FromHost::Broken,
        FromHost::Sync { request_id },
        FromHost::Adopt {
            modules: vec![AdoptedModule {
                id: module,
                code: "export {};".to_owned(),
                is_self_accepting: true,
                accepted_dependencies: Vec::new(),
            }],
        },
    ];
    let read: Vec<FromHost> = examples("fromHost")
        .into_iter()
        .map(|example| serde_json::from_value(example).unwrap())
        .collect();
    assert_eq!(read, expected);
}
