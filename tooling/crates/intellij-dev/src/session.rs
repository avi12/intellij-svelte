//! One run: the server, kept current. A replaced server is gone before the next starts, as the next
//! takes its port or its IDE. A rebuilt `intellij-dev` takes the whole run over, and this one only
//! waits for it.

use std::ffi::{OsStr, OsString};
use std::process::{ExitCode, ExitStatus};
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::time::Duration;

use handover::{ADOPT_FLAG, SUPERVISED_FLAG};

use crate::command::{Mode, Options, Origin};
use crate::error::Result;
use crate::program::{remove_leftovers, Running};
use crate::session::builds::{Builds, Rebuilt, OWN};

mod builds;
#[cfg(test)]
mod tests;

/// How long the crates have to be still before they are built.
const QUIET: Duration = Duration::from_millis(500);
/// How often a program that ended on its own is looked for.
const POLL: Duration = Duration::from_millis(200);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Event {
    /// Something changed under the crates.
    Edited,
    /// This process's input ended: whoever started it wants it gone.
    InputEnded,
}

#[derive(Debug, Clone, Copy)]
enum Start {
    First,
    Replacement,
}

fn start_server(options: &Options, start: Start) -> Result<Running> {
    let mut arguments: Vec<&OsStr> = options
        .server_arguments
        .iter()
        .map(OsString::as_os_str)
        .collect();
    let is_dev_loop = options.mode == Mode::Dev;
    if is_dev_loop {
        arguments.push(OsStr::new(SUPERVISED_FLAG));
        if matches!(start, Start::Replacement) {
            arguments.push(OsStr::new(ADOPT_FLAG));
        }
    }
    Running::start(&options.server, &arguments)
}

fn exit_code(status: ExitStatus) -> ExitCode {
    let code = status.code().and_then(|code| u8::try_from(code).ok());
    code.map_or(ExitCode::FAILURE, ExitCode::from)
}

/// Waits until nothing was edited for a moment; returns whether the input ended meanwhile.
fn settle(events: &Receiver<Event>) -> bool {
    loop {
        match events.recv_timeout(QUIET) {
            Ok(Event::Edited) => {}
            Ok(Event::InputEnded) => return true,
            Err(_) => return false,
        }
    }
}

/// Waits for a program that took the run over, and ends the way it does.
fn follow(mut successor: Running, events: &Receiver<Event>) -> Result<ExitCode> {
    loop {
        match events.recv_timeout(POLL) {
            Ok(Event::InputEnded) => successor.release_input(),
            Ok(Event::Edited) | Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return successor.stop().map(exit_code),
        }
        if let Some(status) = successor.ended()? {
            return Ok(exit_code(status));
        }
    }
}

/// Runs the server until it ends, or the input does. `cargo` builds a package and says whether it
/// succeeded.
pub(crate) fn run(
    options: &Options,
    events: &Receiver<Event>,
    cargo: impl FnMut(&str) -> bool,
) -> Result<ExitCode> {
    remove_leftovers(&options.server);
    let first = match options.origin {
        Origin::Launched => Start::First,
        Origin::Successor => Start::Replacement,
    };
    let mut builds = Builds::new(options, cargo);
    let mut server = start_server(options, first)?;
    loop {
        match events.recv_timeout(POLL) {
            Ok(Event::Edited) => {}
            Ok(Event::InputEnded) | Err(RecvTimeoutError::Disconnected) => break,
            Err(RecvTimeoutError::Timeout) => {
                let Some(status) = server.ended()? else {
                    continue;
                };
                return Ok(exit_code(status));
            }
        }
        if settle(events) {
            break;
        }
        match builds.run() {
            Rebuilt::Nothing => {}
            Rebuilt::Server => {
                server.stop()?;
                server = start_server(options, Start::Replacement)?;
                eprintln!("[hot] {} replaced", options.mode.server_package());
            }
            Rebuilt::Own(program) => {
                server.stop()?;
                match Running::start(&program, &options.successor_arguments()) {
                    Ok(successor) => {
                        eprintln!("[hot] {OWN} replaced");
                        return follow(successor, events);
                    }
                    Err(error) => {
                        eprintln!("The new {OWN} did not start: {error}");
                        server = start_server(options, Start::Replacement)?;
                    }
                }
            }
        }
    }
    server.stop().map(exit_code)
}
