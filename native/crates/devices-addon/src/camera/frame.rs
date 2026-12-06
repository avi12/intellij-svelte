//! What a capture thread hands JavaScript: the newest picture and nothing queued behind it, so a
//! slow reader costs dropped frames and never memory.

use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};

/// How a capture thread stopped.
#[derive(Clone)]
pub(super) enum End {
    /// `close` was called.
    Closed,
    /// The device failed or went away.
    Failed(String),
}

/// What waiting for a picture came to.
pub(super) enum Wait {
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
pub(super) struct Mailbox {
    state: Mutex<State>,
    ready: Condvar,
}

impl Mailbox {
    fn lock(&self) -> MutexGuard<'_, State> {
        // A thread that panicked left a whole slot or none: either is fine to read
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Puts a picture in the slot, replacing one nobody took.
    pub(super) fn publish(&self, data: Vec<u8>) {
        let mut state = self.lock();
        state.latest = Some(data);
        state.sequence = state.sequence.wrapping_add(1);
        self.ready.notify_all();
    }

    /// Ends the stream, which wakes everyone waiting. The first end stands.
    pub(super) fn finish(&self, end: End) {
        let mut state = self.lock();
        state.end.get_or_insert(end);
        self.ready.notify_all();
    }

    /// Blocks until a picture newer than `after` is in the slot, or the stream ended.
    pub(super) fn wait_next(&self, after: u32) -> Wait {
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

/// How the pixels of a 32-bit picture lie in memory.
pub(super) struct Layout {
    pub(super) width: usize,
    pub(super) height: usize,
    /// Bytes from one row to the next.
    pub(super) pitch: usize,
    /// Whether the first row in memory is the bottom one.
    pub(super) is_bottom_up: bool,
}

const BYTES_PER_PIXEL: usize = 4;

/// Turns blue-green-red-padding pixels into the red-green-blue-opaque rows of the web's
/// `ImageData`, top row first. `None` when `source` is shorter than the layout says.
pub(super) fn bgrx_to_rgba(source: &[u8], layout: &Layout) -> Option<Vec<u8>> {
    let row_bytes = layout.width.checked_mul(BYTES_PER_PIXEL)?;
    let is_pitch_short = layout.pitch < row_bytes;
    if is_pitch_short {
        return None;
    }
    let mut rows: Vec<&[u8]> = source
        .chunks(layout.pitch)
        .take(layout.height)
        .map(|row| row.get(..row_bytes))
        .collect::<Option<_>>()?;
    let is_cut_short = rows.len() < layout.height;
    if is_cut_short {
        return None;
    }
    if layout.is_bottom_up {
        rows.reverse();
    }
    let mut picture = Vec::with_capacity(row_bytes.checked_mul(layout.height)?);
    for row in rows {
        let (pixels, _) = row.as_chunks::<BYTES_PER_PIXEL>();
        for &[blue, green, red, _] in pixels {
            picture.extend_from_slice(&[red, green, blue, u8::MAX]);
        }
    }
    Some(picture)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn layout(is_bottom_up: bool) -> Layout {
        Layout {
            width: 1,
            height: 2,
            pitch: PITCH,
            is_bottom_up,
        }
    }

    const PITCH: usize = 8;
    // Two rows of one pixel, each followed by padding to the pitch
    const MEMORY: [u8; 16] = [1, 2, 3, 0, 9, 9, 9, 9, 4, 5, 6, 0, 9, 9, 9, 9];

    #[test]
    fn top_down_keeps_row_order_and_swaps_channels() {
        let picture = bgrx_to_rgba(&MEMORY, &layout(false)).unwrap();
        assert_eq!(picture, [3, 2, 1, 255, 6, 5, 4, 255]);
    }

    #[test]
    fn bottom_up_reverses_the_rows() {
        let picture = bgrx_to_rgba(&MEMORY, &layout(true)).unwrap();
        assert_eq!(picture, [6, 5, 4, 255, 3, 2, 1, 255]);
    }

    #[test]
    fn a_short_buffer_is_refused() {
        assert!(bgrx_to_rgba(&MEMORY[..8], &layout(false)).is_none());
    }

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
