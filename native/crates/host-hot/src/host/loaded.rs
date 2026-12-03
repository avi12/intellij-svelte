//! Waits until a sandbox IDE has loaded a rebuilt plugin: the host stamps a file each time it
//! loads, so an edit made while the IDE unloads the old version is built after the new one is in.

use std::time::Duration;

const TIMEOUT: Duration = Duration::from_secs(40);
const POLL: Duration = Duration::from_millis(250);
/// The IDE only notices a jar changed in place; one that was replaced is nudged this often.
const NUDGE_EVERY: Duration = Duration::from_secs(6);

pub(crate) trait Probe {
    /// When the host last reported that it loaded, in milliseconds since the epoch.
    fn stamp_ms(&mut self) -> Option<u128>;
    fn now_ms(&mut self) -> u128;
    fn wait(&mut self, pause: Duration);
    fn nudge(&mut self);
}

/// Whether a stamp no older than `since_ms` showed up in time.
pub(crate) fn wait_until_loaded(probe: &mut dyn Probe, since_ms: u128) -> bool {
    let deadline = probe.now_ms() + TIMEOUT.as_millis();
    let mut next_nudge = probe.now_ms() + NUDGE_EVERY.as_millis();
    loop {
        let is_in_time = probe.now_ms() < deadline;
        if !is_in_time {
            break;
        }
        let is_loaded = probe.stamp_ms().unwrap_or(0) >= since_ms;
        if is_loaded {
            return true;
        }
        let is_nudge_due = probe.now_ms() >= next_nudge;
        if is_nudge_due {
            probe.nudge();
            next_nudge = probe.now_ms() + NUDGE_EVERY.as_millis();
        }
        probe.wait(POLL);
    }
    false
}

/// The earliest load stamp that can be of the rebuilt plugin: the moment its newest jar was
/// written, else the start of the rebuild.
pub(crate) fn rebuilt_since_ms(started_ms: u128, jar_times_ms: &[u128]) -> u128 {
    jar_times_ms.iter().copied().fold(started_ms, u128::max)
}

#[cfg(test)]
mod tests {
    use crate::host::loaded::*;

    #[derive(Default)]
    struct Fake {
        clock: u128,
        loads_after_nudges: Option<u32>,
        stamp: Option<u128>,
        nudges: u32,
    }

    impl Probe for Fake {
        fn stamp_ms(&mut self) -> Option<u128> {
            let is_loaded = self
                .loads_after_nudges
                .is_some_and(|wanted| self.nudges >= wanted);
            if is_loaded {
                return Some(1);
            }
            self.stamp
        }

        fn now_ms(&mut self) -> u128 {
            self.clock
        }

        fn wait(&mut self, pause: Duration) {
            self.clock += pause.as_millis();
        }

        fn nudge(&mut self) {
            self.nudges += 1;
        }
    }

    const STARTED_MS: u128 = 100;
    const OLD_JAR_MS: u128 = 90;
    const NEW_JAR_MS: u128 = 200;
    const STARTUP_STAMP_MS: u128 = 150;

    #[test]
    fn a_load_from_before_the_jar_was_written_is_not_a_reload() {
        let mut probe = Fake {
            stamp: Some(STARTUP_STAMP_MS),
            ..Fake::default()
        };
        let since = rebuilt_since_ms(STARTED_MS, &[OLD_JAR_MS, NEW_JAR_MS]);
        assert!(!wait_until_loaded(&mut probe, since));
        assert_eq!(probe.clock, TIMEOUT.as_millis());
    }

    #[test]
    fn a_rebuild_that_wrote_no_newer_jar_counts_loads_from_its_start() {
        let since = rebuilt_since_ms(STARTED_MS, &[OLD_JAR_MS]);
        assert_eq!(since, STARTED_MS);
    }

    #[test]
    fn a_jar_the_ide_did_not_notice_is_nudged_until_it_loads() {
        let mut probe = Fake {
            loads_after_nudges: Some(2),
            ..Fake::default()
        };
        assert!(wait_until_loaded(&mut probe, 1));
        assert_eq!(probe.nudges, 2);
    }
}
