//! One run: the server, kept current. A replaced server is gone before the next starts, as the next
//! takes its port or its IDE. A rebuilt `intellij-dev` takes the whole run over, and this one only
//! waits for it.

use std::ffi::{OsStr, OsString};
use std::process::{ExitCode, ExitStatus};
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::time::Duration;

use handover::{ADOPT_FLAG, SUPERVISED_FLAG};

use crate::chain::{is_alive, Chain, HANDED_OVER};
use crate::command::{Mode, Options, Origin};
use crate::error::Result;
use crate::program::{copies_folder, remove_leftovers, Input, Running};
use crate::session::builds::{Builds, Rebuilt, OWN};
use crate::session::revive::{describe, Revival};

mod builds;
mod revive;
#[cfg(test)]
mod tests;

/// How long the crates have to be still before they are built.
const QUIET: Duration = Duration::from_millis(500);
/// The code of a program that ended without one.
const FAILED: u8 = 1;
/// How often a program that ended on its own is looked for.
const POLL: Duration = Duration::from_secs(1);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Event {
    /// Something changed under the crates.
    Edited,
    /// This process's input ended: whoever started it wants it gone.
    InputEnded,
}

#[derive(Debug, Clone, Copy)]
pub(crate) enum Start {
    First,
    Replacement,
}

pub(crate) fn start_server(options: &Options, start: Start) -> Result<Running> {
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
    Running::start(&options.server, &arguments, Input::Piped)
}

fn exit_code(status: ExitStatus) -> u8 {
    let code = status.code().and_then(|code| u8::try_from(code).ok());
    code.unwrap_or(FAILED)
}

/// Waits until nothing was edited for a moment; returns whether the input ended meanwhile.
pub(crate) fn settle(events: &Receiver<Event>) -> bool {
    loop {
        match events.recv_timeout(QUIET) {
            Ok(Event::Edited) => {}
            Ok(Event::InputEnded) => return true,
            Err(_) => return false,
        }
    }
}

/// How a program the run was handed to ended.
enum Followed {
    /// The way the run ends: the input ended, or the program ended on purpose.
    Ended(u8),
    /// It ended on its own, and the run carries on here.
    Lost(String),
}

/// Waits for a program that took the run over, and ends the way it does.
fn follow(
    mut successor: Running,
    events: &Receiver<Event>,
    chain: Option<&Chain>,
) -> Result<Followed> {
    let mut is_released = false;
    loop {
        match events.recv_timeout(POLL) {
            Ok(Event::InputEnded) => {
                is_released = true;
                successor.release_input();
            }
            Ok(Event::Edited) | Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => {
                return successor
                    .stop()
                    .map(|status| Followed::Ended(exit_code(status)));
            }
        }
        if let Some(status) = successor.ended()? {
            let is_handed_over = status.code() == Some(i32::from(HANDED_OVER));
            let latest = chain.filter(|_| is_handed_over).and_then(Chain::current);
            if let Some(latest) = latest {
                return wait_for(latest, events, successor, chain);
            }
            let is_over = status.success() || is_released;
            if is_over {
                return Ok(Followed::Ended(exit_code(status)));
            }
            return Ok(Followed::Lost(format!(
                "the new {OWN} {}",
                describe(status)
            )));
        }
    }
}

/// Waits for the program the run was handed to, which is no child of this process: the input
/// the run was started with is what ends it.
fn wait_for(
    mut latest: u32,
    events: &Receiver<Event>,
    mut first: Running,
    chain: Option<&Chain>,
) -> Result<Followed> {
    let mut is_released = false;
    loop {
        match events.recv_timeout(POLL) {
            Ok(Event::InputEnded) | Err(RecvTimeoutError::Disconnected) => {
                is_released = true;
                first.release_input();
            }
            Ok(Event::Edited) | Err(RecvTimeoutError::Timeout) => {}
        }
        if !is_alive(latest) {
            // The latest handed the run on in turn: it named the next before it left
            let current = chain.and_then(Chain::current);
            if let Some(next) = successor_of(latest, current) {
                latest = next;
                continue;
            }
            let code = chain.and_then(Chain::code);
            chain.inspect(|chain| chain.clear());
            // A latest program that was killed leaves no code: unless the input ended, the run
            // is not over
            return Ok(match code {
                Some(code) => Followed::Ended(code),
                None if is_released => Followed::Ended(FAILED),
                None => Followed::Lost(format!("the latest {OWN} was killed")),
            });
        }
    }
}

/// The program a gone `latest` handed the run to, if it named another before it left.
fn successor_of(latest: u32, current: Option<u32>) -> Option<u32> {
    current.filter(|&named| named != latest)
}

/// Runs the server until it ends, or the input does. `cargo` builds a package and says whether it
/// succeeded.
pub(crate) fn run(
    options: &Options,
    events: &Receiver<Event>,
    cargo: impl FnMut(&str) -> bool,
) -> Result<ExitCode> {
    let code = drive(options, events, cargo)?;
    // The first process ends with what the latest one ended with
    let is_latest = options.origin == Origin::Successor && code != HANDED_OVER;
    let chain = options
        .anchor_pid()
        .map(|anchor| Chain::new(&copies_folder(&options.server), anchor));
    if let Some(chain) = chain.filter(|_| is_latest) {
        chain.set_code(code)?;
    }
    Ok(ExitCode::from(code))
}

fn drive(
    options: &Options,
    events: &Receiver<Event>,
    cargo: impl FnMut(&str) -> bool,
) -> Result<u8> {
    remove_leftovers(&options.server);
    let first = match options.origin {
        Origin::Launched => Start::First,
        Origin::Successor => Start::Replacement,
    };
    let mut builds = Builds::new(options, cargo);
    let mut revival = Revival::new();
    let mut server = start_server(options, first)?;
    loop {
        match events.recv_timeout(POLL) {
            Ok(Event::Edited) => {}
            Ok(Event::InputEnded) | Err(RecvTimeoutError::Disconnected) => break,
            Err(RecvTimeoutError::Timeout) => {
                let Some(status) = server.ended()? else {
                    revival.check_stable(options);
                    continue;
                };
                // A server that ends well ends the run: its IDE was closed, or another run took over
                if status.success() {
                    return Ok(exit_code(status));
                }
                let reason = format!("{} {}", options.mode.server_package(), describe(status));
                let Some(next) = revival.restart(options, events, &reason) else {
                    return Ok(0);
                };
                server = next;
                continue;
            }
        }
        if settle(events) {
            break;
        }
        match builds.run() {
            Rebuilt::Nothing => {}
            Rebuilt::Server => {
                server.stop()?;
                server = match start_server(options, Start::Replacement) {
                    Ok(started) => started,
                    Err(error) => {
                        let reason =
                            format!("{} did not start ({error})", options.mode.server_package());
                        let Some(next) = revival.restart(options, events, &reason) else {
                            return Ok(0);
                        };
                        next
                    }
                };
                eprintln!("[hot] {} replaced", options.mode.server_package());
            }
            Rebuilt::Own(program) => {
                server.stop()?;
                let arguments = options.successor_arguments();
                let arguments: Vec<&OsStr> = arguments.iter().map(OsString::as_os_str).collect();
                let chain = options
                    .anchor_pid()
                    .map(|anchor| Chain::new(&copies_folder(&options.server), anchor));
                // Only the first process stays to follow; any other leaves once the next runs
                let is_anchor = options.origin == Origin::Launched;
                let is_followed_here = is_anchor || chain.is_none();
                let input = if is_followed_here {
                    Input::Piped
                } else {
                    Input::Inherited
                };
                if is_anchor {
                    chain.iter().for_each(Chain::clear);
                }
                let lost = match Running::start(&program, &arguments, input) {
                    Ok(successor) => {
                        eprintln!("[hot] {OWN} replaced");
                        // The first one's own child is the run's latest until a successor names another
                        if let Some(chain) = chain.as_ref().filter(|_| !is_anchor) {
                            chain.set_current(successor.id())?;
                        }
                        if !is_followed_here {
                            return Ok(HANDED_OVER);
                        }
                        match follow(successor, events, chain.as_ref())? {
                            Followed::Ended(code) => return Ok(code),
                            Followed::Lost(reason) => reason,
                        }
                    }
                    Err(error) => format!("the new {OWN} did not start: {error}"),
                };
                // The program of the run is this one again, with the server it had
                let Some(next) = revival.restart(options, events, &lost) else {
                    return Ok(0);
                };
                server = next;
            }
        }
    }
    server.stop().map(exit_code)
}

#[cfg(test)]
mod successor_tests {
    use crate::session::successor_of;

    #[test]
    fn a_program_that_handed_over_again_is_followed_not_taken_for_killed() {
        assert_eq!(successor_of(5, Some(6)), Some(6));
        assert_eq!(successor_of(5, Some(5)), None);
        assert_eq!(successor_of(5, None), None);
    }
}
