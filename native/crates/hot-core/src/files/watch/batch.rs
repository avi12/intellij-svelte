//! Debounce: the changes of one burst become one batch.

use std::collections::BTreeSet;
use std::path::PathBuf;
use std::sync::mpsc::Receiver;
use std::thread;
use std::time::{Duration, Instant};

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
pub(super) fn next_batch(changes: &Receiver<Change>) -> Option<Batch> {
    let mut batch = Batch::default();
    let mut arrived = vec![changes.recv().ok()?];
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
            return Some(batch);
        }
        thread::sleep(quiet);
        arrived.extend(changes.try_iter());
        let is_mid_write = started.elapsed() < LONGEST_EMPTY && batch.has_empty_file();
        let is_done = arrived.is_empty() && !is_mid_write;
        if is_done {
            return Some(batch);
        }
    }
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;
    use std::sync::mpsc;
    use std::thread;
    use std::time::Duration;

    use crate::files::watch::batch::*;

    fn change(path: &str, is_structural: bool, quiet: u64) -> Change {
        Change {
            path: PathBuf::from(path),
            is_structural,
            quiet: Duration::from_millis(quiet),
        }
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
