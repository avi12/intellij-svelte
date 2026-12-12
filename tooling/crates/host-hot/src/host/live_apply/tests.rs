use std::collections::BTreeMap;
use std::fs;

use crate::host::live_apply::*;

/// How often the fake host looks for a request, and how many times.
const HOST_POLL: Duration = Duration::from_millis(5);
const HOST_LOOKS: u32 = 800;
/// Longer than the receipt timeout, so the dialog is what is waited for.
const DIALOG: Duration = Duration::from_millis(2500);

/// The receipt allows for the fake host's thread starting late on a loaded machine.
const TEST_TIMING: Timing = Timing {
    receipt: Duration::from_secs(2),
    apply: Duration::from_secs(20),
    notice: Duration::from_millis(50),
    poll: Duration::from_millis(10),
};

/// A host that receives the request at once and answers after `hold`, as one behind a dialog does.
fn host(exchange: &Path, hold: Duration) {
    let request = exchange.join(REQUEST_FILE);
    for _ in 0..HOST_LOOKS {
        thread::sleep(HOST_POLL);
        let Some(Receipt { stamp }) = read_json(&request) else {
            continue;
        };
        let receipt = format!("{{\"stamp\":{stamp}}}");
        fs::write(exchange.join(RECEIPT_FILE), receipt).unwrap();
        thread::sleep(hold);
        let answer = format!(
            "{{\"stamp\":{stamp},\"registered\":1,\"disposed\":0,\"notes\":[],\"errors\":[]}}"
        );
        fs::write(exchange.join(ANSWER_FILE), answer).unwrap();
        return;
    }
}

#[test]
fn a_host_held_by_a_dialog_is_waited_for_and_why_is_said_once() {
    let folder = tempfile::tempdir().unwrap();
    let exchange = folder.path().to_path_buf();
    let answering = thread::spawn({
        let exchange = exchange.clone();
        move || host(&exchange, DIALOG)
    });
    let changed = [
        "src/main/resources/intellij-svelte-dev.json".to_owned(),
        "app/textmate/toy/toy.json".to_owned(),
    ];
    let mut notices = 0;
    let renewed = BTreeMap::from([("p.A".to_owned(), "p.A$$v1".to_owned())]);
    let asked = Changes {
        files: &changed,
        is_code_old: false,
        renewed: &renewed,
    };
    let applied = apply_live(&exchange, &asked, &mut || notices += 1, TEST_TIMING).unwrap();
    answering.join().unwrap();
    assert_eq!(applied.unwrap().registered, 1);
    assert_eq!(notices, 1);
    let sent = fs::read_to_string(exchange.join(REQUEST_FILE)).unwrap();
    assert!(sent.contains("\"resources\":[\"intellij-svelte-dev.json\"]"));
    assert!(sent.contains("\"appFiles\":[\"textmate/toy/toy.json\"]"));
    assert!(sent.contains("\"redefined\":{\"p.A\":\"p.A$$v1\"}"));
}

#[test]
fn with_no_host_to_read_the_request_the_wait_ends() {
    let folder = tempfile::tempdir().unwrap();
    let renewed = BTreeMap::new();
    let asked = Changes {
        files: &[],
        is_code_old: false,
        renewed: &renewed,
    };
    let applied = apply_live(folder.path(), &asked, &mut || {}, TEST_TIMING).unwrap();
    assert!(applied.is_none());
}

#[test]
fn the_console_line_counts_what_was_registered_and_removed() {
    let applied = Applied {
        stamp: 1,
        registered: 2,
        disposed: 1,
        notes: Vec::new(),
        errors: Vec::new(),
        failure: None,
    };
    assert_eq!(
        summary(&applied, Duration::from_millis(4500)),
        "Applied live in 4.5 s: 2 registered, 1 removed"
    );
}

#[test]
fn a_clear_notice_is_written_with_the_field_names_the_host_reads() {
    let notice = Notice {
        key: "transient",
        is_clear: true,
        title: "",
        text: "",
    };
    let json = serde_json::to_string(&notice).unwrap();
    assert!(json.contains("\"isClear\":true"), "{json}");
}
