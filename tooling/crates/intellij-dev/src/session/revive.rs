//! A server that ended without being asked to, and the wait before it starts again: the run never
//! ends because a program of it failed, only because its input did.

use std::process::ExitStatus;
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::time::{Duration, Instant};

use problem_feed::{Cause, Feed, Report, Source};

use crate::command::Options;
use crate::program::Running;
use crate::session::{settle, start_server, Event, Start};

/// The wait before the first new start.
const FIRST_DELAY: Duration = Duration::from_secs(1);
/// The longest wait between two starts.
const LONGEST_DELAY: Duration = Duration::from_secs(30);
/// How long a server runs before the failures before it are forgotten.
const STABLE: Duration = Duration::from_secs(30);

/// How a server ended, in words.
pub(super) fn describe(status: ExitStatus) -> String {
    status.code().map_or_else(
        || "ended without an exit code".to_owned(),
        |code| format!("ended with code {code}"),
    )
}

/// The waits between starts of a server that keeps failing.
#[derive(Debug)]
pub(super) struct Revival {
    delay: Duration,
    started: Instant,
    is_reported: bool,
}

impl Revival {
    pub(super) fn new() -> Self {
        Self {
            delay: FIRST_DELAY,
            started: Instant::now(),
            is_reported: false,
        }
    }

    /// Forgets the failures once the server has run for a while, and says so to the feed.
    pub(super) fn check_stable(&mut self, options: &Options) {
        let is_unsettled = self.started.elapsed() < STABLE;
        if is_unsettled {
            return;
        }
        self.delay = FIRST_DELAY;
        if !std::mem::take(&mut self.is_reported) {
            return;
        }
        if let Some(root) = options.plugin_root() {
            Feed::new(root).recover(Source::DevServer, Cause::Internal);
        }
    }

    /// Starts the server again after `reason`, once the wait is over. An edit ends the wait, as it
    /// may be the fix. `None` when the input ended meanwhile.
    pub(super) fn restart(
        &mut self,
        options: &Options,
        events: &Receiver<Event>,
        reason: &str,
    ) -> Option<Running> {
        let server = options.mode.server_package();
        loop {
            let detail = format!("{reason}: starting {server} again in {:?}", self.delay);
            say(options, &detail);
            self.is_reported = true;
            if wait(events, self.delay) {
                return None;
            }
            self.delay = (self.delay * 2).min(LONGEST_DELAY);
            match start_server(options, Start::Replacement) {
                Ok(running) => {
                    self.started = Instant::now();
                    return Some(running);
                }
                Err(error) => eprintln!("{server} did not start: {error}"),
            }
        }
    }
}

/// Waits `delay`, or less when something is edited; whether the input ended.
fn wait(events: &Receiver<Event>, delay: Duration) -> bool {
    match events.recv_timeout(delay) {
        Ok(Event::Edited) => settle(events),
        Ok(Event::InputEnded) | Err(RecvTimeoutError::Disconnected) => true,
        Err(RecvTimeoutError::Timeout) => false,
    }
}

/// Tells the console and the plugin's problem feed what happened to the server.
fn say(options: &Options, detail: &str) {
    eprintln!("{detail}");
    let Some(root) = options.plugin_root() else {
        return;
    };
    Feed::new(root).raise(&Report {
        source: Source::DevServer,
        cause: Cause::Internal,
        title: "Dev server ended on its own",
        detail,
    });
}
