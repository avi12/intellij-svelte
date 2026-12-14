//! What a capture thread hands JavaScript: the newest picture and nothing queued behind it, so a
//! slow reader costs dropped frames and never memory.

use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};

/// How a capture thread stopped.
#[derive(Clone)]
pub(crate) enum End {
    /// `close` was called.
    Closed,
    /// The device failed or went away.
    #[cfg_attr(
        not(any(windows, target_os = "linux")),
        expect(dead_code, reason = "only the Windows capture thread fails a stream")
    )]
    Failed(String),
}

/// What waiting for a picture came to.
pub(crate) enum Wait {
    Frame { sequence: u32, data: Vec<u8> },
    Ended(End),
}

#[derive(Default)]
struct State {
    latest: Option<Vec<u8>>,
    sequence: u32,
    end: Option<End>,
}

/// One slot, written by the capture thread and read by whoever asks for the next picture.
#[derive(Default)]
pub(crate) struct Mailbox {
    state: Mutex<State>,
    ready: Condvar,
}

impl Mailbox {
    fn lock(&self) -> MutexGuard<'_, State> {
        // A thread that panicked left a whole slot or none: either is fine to read
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Puts a picture in the slot, replacing one nobody took.
    #[cfg_attr(
        not(any(windows, target_os = "linux")),
        expect(
            dead_code,
            reason = "only the Windows capture thread publishes pictures"
        )
    )]
    pub(crate) fn publish(&self, data: Vec<u8>) {
        let mut state = self.lock();
        state.latest = Some(data);
        state.sequence = state.sequence.wrapping_add(1);
        self.ready.notify_all();
    }

    /// Ends the stream, which wakes everyone waiting. The first end stands.
    pub(crate) fn finish(&self, end: End) {
        let mut state = self.lock();
        state.end.get_or_insert(end);
        self.ready.notify_all();
    }

    /// Blocks until a picture newer than `after` is in the slot, or the stream ended.
    pub(crate) fn wait_next(&self, after: u32) -> Wait {
        let mut state = self.lock();
        loop {
            let is_newer = state.sequence != after;
            if is_newer {
                if let Some(data) = state.latest.take() {
                    return Wait::Frame {
                        sequence: state.sequence,
                        data,
                    };
                }
            }
            if let Some(end) = &state.end {
                return Wait::Ended(end.clone());
            }
            state = self
                .ready
                .wait(state)
                .unwrap_or_else(PoisonError::into_inner);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_newest_picture_waits() {
        let mailbox = Mailbox::default();
        mailbox.publish(vec![1]);
        mailbox.publish(vec![2]);
        let Wait::Frame { sequence, data } = mailbox.wait_next(0) else {
            panic!("no frame");
        };
        assert_eq!((sequence, data), (2, vec![2]));
    }

    #[test]
    fn finishing_wakes_a_reader_and_the_first_end_stands() {
        let mailbox = Mailbox::default();
        mailbox.finish(End::Failed("gone".into()));
        mailbox.finish(End::Closed);
        assert!(matches!(mailbox.wait_next(0), Wait::Ended(End::Failed(_))));
    }
}
