use std::ffi::OsString;

use crate::command::{parse, Options, EXCLUSIVE_FLAGS, OPEN_WITHOUT_SANDBOX};
use crate::error::Result;

fn parsed(line: &str) -> Result<Options> {
    parse(line.split_whitespace().map(OsString::from).collect())
}

fn refusal(flags: &str) -> Option<String> {
    let found = parsed(&format!("dev --server host-hot -- {flags}"));
    found.err().map(|error| error.to_string())
}

#[test]
fn hands_what_follows_the_separator_to_the_server() {
    let options = parsed("dev --server host-hot -- --node node --sandbox --open app").unwrap();
    assert_eq!(
        options.server_arguments,
        ["--node", "node", "--sandbox", "--open", "app"]
    );
    assert_eq!(options.watched_workspace(), None);
}

#[test]
fn refuses_flags_of_dev_it_cannot_honour() {
    assert_eq!(
        refusal("--sandbox --attach plugins").as_deref(),
        Some(EXCLUSIVE_FLAGS)
    );
    assert_eq!(refusal("--open app").as_deref(), Some(OPEN_WITHOUT_SANDBOX));
    assert_eq!(refusal("--attach plugins"), None);
    assert_eq!(refusal("--sandbox --open app"), None);
    // A value is never read as a flag
    assert_eq!(refusal("--root --open"), None);
}

#[test]
fn the_successor_is_told_it_takes_over_once() {
    let options = parsed("pages --server web-hot -- --port 1").unwrap();
    let next = options.successor_arguments();
    let anchor = std::process::id().to_string();
    assert_eq!(
        next,
        [
            "pages",
            "--successor",
            "--anchor",
            anchor.as_str(),
            "--server",
            "web-hot",
            "--",
            "--port",
            "1"
        ]
    );
    let second = parse(next.clone()).unwrap();
    assert_eq!(second.successor_arguments(), next);
    assert_eq!(second.anchor_pid(), Some(std::process::id()));
}

#[test]
fn names_the_plugin_the_server_arguments_name() {
    let options = parsed("dev --server host-hot -- --node node --root plugin").unwrap();
    assert_eq!(options.plugin_root(), Some(std::path::Path::new("plugin")));
    let pages = parsed("pages --server web-hot -- --port 1").unwrap();
    assert_eq!(pages.plugin_root(), None);
}
