//! Debounce: the changes of one burst become one batch.

use std::collections::BTreeSet;
use std::path::PathBuf;
use std::sync::mpsc::Receiver;
use std::thread;
use std::time::{Duration, Instant};

use crate::protocol::RequestId;

/// A batch is delivered after this long even if writes keep coming.
const LONGEST_BATCH: Duration = Duration::from_millis(500);
/// A batch that waits longer than usual may take this many of its quiet windows.
const LONGEST_WINDOWS: u32 = 4;
/// How long an empty file is taken for one that is being written.
const LONGEST_EMPTY: Duration = Duration::from_millis(50);

/// The paths that changed within one quiet window.
#[derive(Debug, Default, PartialEq, Eq)]
pub(crate) struct Batch {
    pub(crate) paths: BTreeSet<PathBuf>,
    /// Files appeared, disappeared or settings changed.
    pub(crate) is_structural: bool,
}

impl Batch {
    pub(crate) fn merge(&mut self, later: Self) {
        self.is_structural |= later.is_structural;
        self.paths.extend(later.paths);
    }

    /// Whether a changed file holds nothing: a writer empties a file before it fills it.
    fn has_empty_file(&self) -> bool {
        self.paths.iter().any(|path| {
            path.metadata()
                .is_ok_and(|found| found.is_file() && found.len() == 0)
        })
    }
}

/// What the debounce thread is sent.
pub(super) enum Signal {
    Change(Change),
    /// Asks to be told once the changes sent before it have been delivered.
    Mark(RequestId),
}

/// What the debounce thread delivers, in this order.
#[derive(Debug, Default, PartialEq, Eq)]
pub(crate) struct Delivery {
    pub(crate) batch: Option<Batch>,
    /// The marks that arrived before or while the batch was gathered.
    pub(crate) marks: Vec<RequestId>,
}

/// One changed path, and how long the files must be quiet before it is delivered.
pub(super) struct Change {
    pub(super) path: PathBuf,
    pub(super) is_structural: bool,
    pub(super) quiet: Duration,
}

/// Blocks for the first change, then gathers until quiet. A modified directory is dropped: Windows
/// reports it whenever one of its files is written.
///
/// The wait is a sleep rather than a timed receive: on Windows a sleep ends on time, a timed
/// receive only at the next tick of a 15 ms clock.
pub(super) fn next_delivery(signals: &Receiver<Signal>) -> Option<Delivery> {
    let mut marks = Vec::new();
    let mut batch = Batch::default();
    let mut arrived = Vec::new();
    sort(signals.recv().ok()?, &mut arrived, &mut marks);
    // Marks sent just after a change are answered with it
    for signal in signals.try_iter() {
        sort(signal, &mut arrived, &mut marks);
    }
    if arrived.is_empty() {
        return Some(Delivery { batch: None, marks });
    }
    let started = Instant::now();
    let mut quiet = Duration::ZERO;
    loop {
        for change in arrived.drain(..) {
            quiet = quiet.max(change.quiet);
            let is_relevant = change.is_structural || !change.path.is_dir();
            if is_relevant {
                batch.is_structural |= change.is_structural;
                batch.paths.insert(change.path);
            }
        }
        let is_overdue = started.elapsed() >= LONGEST_BATCH.max(quiet * LONGEST_WINDOWS);
        if is_overdue {
            break;
        }
        thread::sleep(quiet);
        for signal in signals.try_iter() {
            sort(signal, &mut arrived, &mut marks);
        }
        let is_mid_write = started.elapsed() < LONGEST_EMPTY && batch.has_empty_file();
        let is_done = arrived.is_empty() && !is_mid_write;
        if is_done {
            break;
        }
    }
    Some(Delivery {
        batch: Some(batch),
        marks,
    })
}

fn sort(signal: Signal, changes: &mut Vec<Change>, marks: &mut Vec<RequestId>) {
    match signal {
        Signal::Change(change) => changes.push(change),
        Signal::Mark(mark) => marks.push(mark),
    }
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;
    use std::sync::mpsc;
    use std::thread;
    use std::time::Duration;

    use crate::files::watch::batch::*;

    fn change(path: &str, is_structural: bool, quiet: u64) -> Signal {
        Signal::Change(Change {
            path: PathBuf::from(path),
            is_structural,
            quiet: Duration::from_millis(quiet),
        })
    }

    fn next_batch(signals: &Receiver<Signal>) -> Option<Batch> {
        next_delivery(signals)?.batch
    }

    #[test]
    fn a_mark_is_delivered_with_the_changes_before_it_or_alone() {
        let (sender, signals) = mpsc::channel();
        sender.send(change("a.ts", false, 1)).unwrap();
        sender.send(Signal::Mark(RequestId(1))).unwrap();
        let delivery = next_delivery(&signals).unwrap();
        assert_eq!(delivery.batch.unwrap().paths.len(), 1);
        assert_eq!(delivery.marks, [RequestId(1)]);
        sender.send(Signal::Mark(RequestId(2))).unwrap();
        let delivery = next_delivery(&signals).unwrap();
        assert_eq!(delivery.batch, None);
        assert_eq!(delivery.marks, [RequestId(2)]);
    }

    #[test]
    fn a_burst_becomes_one_batch() {
        let (sender, changes) = mpsc::channel();
        for (path, is_structural) in [("a.ts", false), ("b.ts", true), ("a.ts", false)] {
            sender.send(change(path, is_structural, 1)).unwrap();
        }
        let batch = next_batch(&changes).unwrap();
        assert_eq!(batch.paths.len(), 2);
        assert!(batch.is_structural);
        drop(sender);
        assert_eq!(next_batch(&changes), None);
    }

    #[test]
    fn a_batch_waits_as_long_as_its_slowest_change_asks() {
        const SLOW: u64 = 200;
        const PAUSE: Duration = Duration::from_millis(40);
        let (sender, changes) = mpsc::channel();
        sender.send(change("dist/a.js", true, SLOW)).unwrap();
        let writer = thread::spawn(move || {
            thread::sleep(PAUSE);
            sender.send(change("dist/b.js", true, 1)).unwrap();
        });
        assert_eq!(next_batch(&changes).unwrap().paths.len(), 2);
        writer.join().unwrap();
    }
}
