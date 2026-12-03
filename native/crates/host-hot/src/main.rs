//! The `host-hot` binary: the long-running part of `intellij-svelte dev`. It watches the project,
//! the framework and the Kotlin host, and brings the IDE up to date. JavaScript runs only as
//! short-lived children: `prepare`, which loads the project's TypeScript, and the framework's build.

use std::process::ExitCode;

mod attach;
mod build;
mod classes;
mod contract;
mod error;
mod host;
mod options;
mod report;
mod session;
mod watch;

fn main() -> ExitCode {
    let arguments = std::env::args_os().skip(1);
    let outcome = options::parse(arguments).and_then(|options| session::run(&options));
    outcome.unwrap_or_else(|error| {
        eprintln!("{error}");
        ExitCode::FAILURE
    })
}
