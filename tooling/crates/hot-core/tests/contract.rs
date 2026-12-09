//! The contract fixture `src/protocol/contract/wire.schema.json`, generated from the zod schemas: the line
//! protocol's examples must read as the server reads them, and `tests/wire.json` (which the server's own tests
//! spell its messages against) must be the fixture's examples.

use hot_core::protocol::FromHost;
use serde_json::Value;

const FIXTURE: &str = include_str!("../../../../src/protocol/contract/wire.schema.json");
const SPELLED: &str = include_str!("wire.json");

fn examples(direction: &str) -> Option<Vec<Value>> {
    let contract: Value = serde_json::from_str(FIXTURE).ok()?;
    let found = contract.pointer(&format!("/native/{direction}/examples"))?;
    found.as_array().cloned()
}

#[test]
fn the_server_reads_every_message_the_runtime_sends_in_the_fixture() {
    let sent = examples("fromHost").unwrap();
    assert_ne!(sent.len(), 0);
    for example in sent {
        let text = example.to_string();
        assert!(
            serde_json::from_value::<FromHost>(example).is_ok(),
            "the server cannot read {text}"
        );
    }
}

#[test]
fn the_examples_of_the_servers_tests_are_the_fixtures() {
    let spelled: Value = serde_json::from_str(SPELLED).unwrap();
    assert_eq!(spelled["toHost"], Value::Array(examples("toHost").unwrap()));
    assert_eq!(
        spelled["fromHost"],
        Value::Array(examples("fromHost").unwrap())
    );
}
