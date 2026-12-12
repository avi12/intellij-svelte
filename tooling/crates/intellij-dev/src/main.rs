//! The `intellij-dev` binary: the process `intellij-svelte dev`, and the server of web view pages,
//! run under. It starts the server (`host-hot` or `web-hot`) from a copy, and when the crates of a
//! linked framework are edited builds the server, or itself, anew and puts it in place of the one
//! that runs. The IDE and open pages take no part. The end of its input ends it.

use std::process::ExitCode;

use crate::error::Result;
use crate::session::Event;

mod chain;
mod command;
mod error;
mod program;
mod session;
mod sources;

fn run() -> Result<ExitCode> {
    let options = command::parse(std::env::args_os().skip(1).collect())?;
    let (sender, events) = std::sync::mpsc::channel();
    // Dropped with the run, which ends the watching
    let _watcher = options
        .watched_workspace()
        .map(|workspace| sources::watch(workspace, sender.clone()))
        .transpose()?;
    handover::on_input_end(std::io::stdin(), move || {
        // Nobody listens once the run ends
        let _ = sender.send(Event::InputEnded);
    });
    session::run(&options, &events, |package| {
        options
            .watched_workspace()
            .is_some_and(|workspace| sources::cargo_build(workspace, package))
    })
}

fn main() -> ExitCode {
    run().unwrap_or_else(|error| {
        eprintln!("{error}");
        ExitCode::FAILURE
    })
}
