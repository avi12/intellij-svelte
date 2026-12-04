//! A batch is due once its files have been quiet, however steadily events keep arriving.

use std::time::{Duration, Instant};

/// How long the files must be quiet.
pub(crate) const QUIET: Duration = Duration::from_millis(400);
/// A batch waits at most this many quiet windows.
const MAX_WAIT_WINDOWS: u32 = 10;

#[derive(Debug, Default)]
pub(crate) struct Debouncer {
    deadline: Option<Instant>,
    latest: Option<Instant>,
}

impl Debouncer {
    /// A change seen at `now` restarts the quiet window.
    pub(crate) fn push(&mut self, now: Instant) {
        let latest = *self
            .latest
            .get_or_insert_with(|| now + QUIET * MAX_WAIT_WINDOWS);
        self.deadline = Some(latest.min(now + QUIET));
    }

    pub(crate) const fn deadline(&self) -> Option<Instant> {
        self.deadline
    }

    /// Whether the batch is due at `now`, which ends it.
    pub(crate) fn take(&mut self, now: Instant) -> bool {
        let is_due = self.deadline.is_some_and(|deadline| now >= deadline);
        if is_due {
            self.deadline = None;
            self.latest = None;
        }
        is_due
    }
}

#[cfg(test)]
mod tests {
    use crate::watch::debounce::*;

    #[test]
    fn steady_events_cannot_hold_a_batch_for_ever() {
        let start = Instant::now();
        let step = QUIET / 2;
        let mut debouncer = Debouncer::default();
        let mut now = start;
        loop {
            let is_before_limit = now < start + QUIET * MAX_WAIT_WINDOWS;
            if !is_before_limit {
                break;
            }
            debouncer.push(now);
            assert!(!debouncer.take(now));
            now += step;
        }
        debouncer.push(now);
        assert!(debouncer.take(now));
        assert_eq!(debouncer.deadline(), None);
    }
}
