//! When the newest host is swapped into an IDE that started again: once its hot-swap agent
//! answers. A restarted IDE starts its agent a moment after its processes appear, and that agent
//! waits for the closing IDE to give back the exchange folder, so a swap tried at once finds no
//! agent and the app would wait on a host that never comes. The agent answers before the IDE has
//! loaded the plugin, so a swap that found no class of it is tried again until it has.

use std::time::{Duration, Instant};

use problem_feed::{Cause, Report as Problem, Source};

use crate::error::Result;
use crate::host::failure::Failure;
use crate::host::plan::Plan;
use crate::host::snapshot;
use crate::jvm::attach::ide::{ide_started, is_agent_alive};
use crate::session::{Session, RESTART_POLL, UNKNOWN_PROTOCOL};

/// How long a restarted IDE's agent is waited for before `dev` says it is missing; the swap is
/// still tried as soon as it answers.
pub(super) const AGENT_START_GRACE: Duration = Duration::from_secs(60);

/// The longest pause between two swaps into an IDE that has not loaded the plugin, which may be
/// never: one that waits on its welcome screen costs next to nothing.
const LONGEST_PAUSE: Duration = Duration::from_secs(60);

/// What the resync of a restarted IDE does at one look.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Step {
    /// The agent answers: the newest host is swapped in now.
    Swap,
    /// No agent yet: looked at again at the next poll.
    Wait,
    /// No agent within the grace: the swap is tried once so the reason is said, and it stays due.
    SayMissing,
}

/// A resync waiting for the agent of a restarted IDE.
#[derive(Debug, Clone, Copy)]
pub(super) struct Awaited {
    since: Instant,
    is_said: bool,
    /// How long the last swap that came too early put off the next.
    pause: Duration,
    /// When the next swap may be tried, after one that came too early.
    retry_at: Option<Instant>,
}

impl Awaited {
    pub(super) fn new() -> Self {
        Self {
            since: Instant::now(),
            is_said: false,
            pause: Duration::ZERO,
            retry_at: None,
        }
    }

    /// Puts the next swap off, longer each time: the plugin was not loaded for this one.
    fn postpone(&mut self, now: Instant) {
        self.pause = next_pause(self.pause);
        self.retry_at = Some(now + self.pause);
    }

    /// The step for this look, remembering that the missing agent was said.
    pub(super) fn step(&mut self, is_agent_alive: bool) -> Step {
        let is_put_off = self.retry_at.is_some_and(|due| Instant::now() < due);
        if is_put_off {
            return Step::Wait;
        }
        let step = step(is_agent_alive, self.since.elapsed(), self.is_said);
        self.is_said |= step == Step::SayMissing;
        step
    }
}

/// Pure: the pause after one of `last`, twice as long within its bounds.
fn next_pause(last: Duration) -> Duration {
    (last * 2).clamp(RESTART_POLL, LONGEST_PAUSE)
}

/// Pure: the step given whether the agent answers, how long it was waited for, and whether its
/// absence was said.
pub(super) fn step(is_agent_alive: bool, waited: Duration, is_said: bool) -> Step {
    if is_agent_alive {
        return Step::Swap;
    }
    let is_to_say = waited >= AGENT_START_GRACE && !is_said;
    if is_to_say {
        return Step::SayMissing;
    }
    Step::Wait
}

impl Session<'_> {
    /// When the developer's IDE started, for an attached run.
    pub(super) fn ide_started(&self) -> Option<std::time::SystemTime> {
        self.report.plugins_folder.as_ref()?;
        ide_started(self.report.ide_home.as_deref()?)
    }

    /// An IDE that restarted loaded the plugin's installed jar again, which may be older than what
    /// this run last swapped in: the newest build is swapped into it, as an edit would.
    pub(super) fn check_ide_restart(&mut self) -> Result<()> {
        let is_resync = std::mem::take(&mut self.is_resync_due);
        let is_recent = self.epoch_checked.elapsed() < RESTART_POLL && !is_resync;
        if is_recent {
            return Ok(());
        }
        self.epoch_checked = Instant::now();
        self.note_ide_start(is_resync);
        let is_alive = self
            .agent_exchange()
            .is_none_or(|exchange| is_agent_alive(&exchange));
        let Some(awaited) = self.awaited_agent.as_mut() else {
            return Ok(());
        };
        let step = awaited.step(is_alive);
        let is_waiting = step == Step::Wait;
        if is_waiting {
            return Ok(());
        }
        let resynced = self.resync();
        let is_answered = step == Step::Swap;
        if is_answered {
            self.settle_awaited();
        }
        resynced
    }

    /// Makes a resync due when the IDE started since the last look, or when this run is new beside it.
    fn note_ide_start(&mut self, is_resync: bool) {
        let started = self.ide_started();
        let is_restarted = self
            .ide_epoch
            .zip(started)
            .is_some_and(|(before, now)| now > before)
            && !is_resync;
        self.ide_epoch = started.or(self.ide_epoch);
        if is_restarted {
            // What an IDE that is gone had not loaded says nothing of this one
            self.awaited_agent = None;
        }
        let is_swap_due = (is_restarted || is_resync) && self.awaited_agent.is_none();
        if !is_swap_due {
            return;
        }
        self.awaited_agent = Some(Awaited::new());
        self.running_protocol = Some(UNKNOWN_PROTOCOL.to_owned());
        if !is_restarted {
            // A run that is new beside an IDE that is not: what that was given before is not known here
            println!("The newest host is swapped into the IDE that runs, as far as it is behind");
            return;
        }
        println!("The IDE runs the jar it installed, so the newest host is swapped in");
        self.problems.raise(&Problem {
            source: Source::Protocol,
            cause: Cause::Held,
            title: "The restarted IDE runs an older host than the build",
            detail: &skew_detail(),
        });
    }

    /// Swaps the newest host in. One that only waited for the plugin to load is built already.
    fn resync(&mut self) -> Result<()> {
        let after = snapshot::read(&self.report.host_directory);
        let (plan, started) = (Plan::resync(), Instant::now());
        if self.is_plugin_awaited() {
            self.deliver(&plan, after, started)?;
        } else {
            self.deploy(&plan, after, started)?;
        }
        self.sync_running_protocol();
        // Taken whole: the host the IDE runs is the build, so the app's protocol matches again
        if self.said_pending.is_none() {
            self.problems.recover(Source::Protocol, Cause::Held);
            self.release_hold();
        }
        Ok(())
    }

    fn is_plugin_awaited(&self) -> bool {
        self.said_pending
            .as_ref()
            .is_some_and(Failure::is_plugin_awaited)
    }

    /// After a swap the agent answered: done, unless the plugin was not loaded for it.
    fn settle_awaited(&mut self) {
        if !self.is_plugin_awaited() {
            self.awaited_agent = None;
            return;
        }
        if let Some(awaited) = self.awaited_agent.as_mut() {
            awaited.postpone(Instant::now());
        }
    }

    /// Keeps the swap due while the IDE has not loaded the plugin. That is no problem to show in
    /// the IDE: it passes as the IDE starts.
    pub(super) fn await_plugin(&mut self, failure: Failure) {
        if !self.is_plugin_awaited() {
            println!(
                "The IDE has not loaded the plugin yet: the newest host is swapped in once it has"
            );
        }
        self.said_pending = Some(failure);
        self.awaited_agent.get_or_insert_with(Awaited::new);
    }
}

/// What the feed says when an IDE restarted: the blocked step and what is done about it.
fn skew_detail() -> String {
    "The IDE started again and loaded the plugin's installed host, which can be older than the build the app was made for: the app and the host then speak different protocol versions, and the app's hot update is refused.
Blocked step: the swap of the newest host into the running JVM, which nothing asked for until the IDE's start was noticed.
Done now: the newest host is swapped in; if classes are held, the held entry names them and a restart runs the whole build".to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_skew_entry_names_the_blocked_step_and_what_is_done() {
        let text = skew_detail();
        assert!(text.contains("Blocked step: the swap of the newest host"));
        assert!(text.contains("Done now"));
    }

    #[test]
    fn a_swap_before_the_plugin_is_loaded_is_tried_again_after_a_pause() {
        let now = Instant::now();
        let mut awaited = Awaited::new();
        assert_eq!(awaited.step(true), Step::Swap);
        awaited.postpone(now);
        assert_eq!(awaited.step(true), Step::Wait);
        awaited.postpone(now.checked_sub(LONGEST_PAUSE).unwrap());
        assert_eq!(awaited.step(true), Step::Swap);
    }

    #[test]
    fn the_pauses_grow_to_a_minute_and_no_further() {
        const LOOKS: usize = 6;
        let mut pause = Duration::ZERO;
        let seconds: Vec<u64> = std::iter::repeat_with(|| {
            pause = next_pause(pause);
            pause.as_secs()
        })
        .take(LOOKS)
        .collect();
        assert_eq!(seconds, [5, 10, 20, 40, 60, 60]);
    }

    #[test]
    fn a_restarted_ide_is_swapped_into_once_its_agent_answers() {
        assert_eq!(step(true, Duration::ZERO, false), Step::Swap);
        assert_eq!(step(true, AGENT_START_GRACE * 3, true), Step::Swap);
    }

    #[test]
    fn an_agent_that_starts_late_is_waited_for_not_reported() {
        assert_eq!(step(false, Duration::from_secs(5), false), Step::Wait);
    }

    #[test]
    fn a_missing_agent_is_said_once_and_still_awaited() {
        assert_eq!(step(false, AGENT_START_GRACE, false), Step::SayMissing);
        assert_eq!(step(false, AGENT_START_GRACE * 2, true), Step::Wait);
        let mut awaited = Awaited {
            since: Instant::now().checked_sub(AGENT_START_GRACE).unwrap(),
            is_said: false,
            pause: Duration::ZERO,
            retry_at: None,
        };
        assert_eq!(awaited.step(false), Step::SayMissing);
        assert_eq!(awaited.step(false), Step::Wait);
        assert_eq!(awaited.step(true), Step::Swap);
    }
}
