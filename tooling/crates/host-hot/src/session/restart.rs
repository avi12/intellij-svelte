//! When the newest host is swapped into an IDE that started again: once its hot-swap agent
//! answers. A restarted IDE starts its agent a moment after its processes appear, and that agent
//! waits for the closing IDE to give back the exchange folder, so a swap tried at once finds no
//! agent and the app would wait on a host that never comes.

use std::time::{Duration, Instant};

/// How long a restarted IDE's agent is waited for before `dev` says it is missing; the swap is
/// still tried as soon as it answers.
pub(super) const AGENT_START_GRACE: Duration = Duration::from_secs(60);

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
}

impl Awaited {
    pub(super) fn new() -> Self {
        Self {
            since: Instant::now(),
            is_said: false,
        }
    }

    /// The step for this look, remembering that the missing agent was said.
    pub(super) fn step(&mut self, is_agent_alive: bool) -> Step {
        let step = step(is_agent_alive, self.since.elapsed(), self.is_said);
        self.is_said |= step == Step::SayMissing;
        step
    }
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

#[cfg(test)]
mod tests {
    use super::*;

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
        };
        assert_eq!(awaited.step(false), Step::SayMissing);
        assert_eq!(awaited.step(false), Step::Wait);
        assert_eq!(awaited.step(true), Step::Swap);
    }
}
