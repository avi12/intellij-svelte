//! The `host-hot` binary: the long-running part of `intellij-svelte dev`. It watches the project,
//! the framework and the Kotlin host, and brings the IDE up to date. JavaScript runs only as
//! short-lived children: `prepare`, which loads the project's TypeScript, and the framework's build.

use std::ffi::OsString;
use std::path::Path;
use std::process::ExitCode;

mod build;
mod contract;
mod error;
mod host;
mod jvm;
mod options;
mod report;
mod session;
mod watch;

/// Rewrites one jar and ends, which the host's tests use.
const REWRITE_COMMAND: &str = "--rewrite";

fn main() -> ExitCode {
    let arguments: Vec<OsString> = std::env::args_os().skip(1).collect();
    let outcome = match arguments.as_slice() {
        [command, running, built, out] if command == REWRITE_COMMAND => {
            let [running, built, out] = [running, built, out].map(Path::new);
            jvm::attach::hot::rewrite_command(running, built, out).map(|()| ExitCode::SUCCESS)
        }
        _ => options::parse(arguments).and_then(|options| session::run(&options)),
    };
    outcome.unwrap_or_else(|error| {
        eprintln!("{error}");
        ExitCode::FAILURE
    })
}
