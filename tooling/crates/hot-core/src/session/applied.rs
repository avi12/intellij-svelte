//! Says on the console, and records for `intellij-svelte status`, each command the host applied.

use std::path::Path;
use std::time::Instant;

use problem_feed::{summarize_restart, summarize_update, Applied, Kind};

/// A command sent to the host that it has not yet reported as applied.
pub(super) struct Sent {
    kind: Kind,
    files: Vec<String>,
    dependents: usize,
    modules: usize,
    started: Instant,
}

impl Sent {
    /// `files` are the ones edited, `dependents` the modules invalidated beyond them.
    pub(super) fn new(kind: Kind, files: Vec<String>, dependents: usize, modules: usize) -> Self {
        Self {
            kind,
            files,
            dependents,
            modules,
            started: Instant::now(),
        }
    }

    /// The record of this command applied now: the line is printed, the record kept in `root`.
    pub(super) fn applied(self, root: &Path) {
        let millis = self.started.elapsed().as_millis();
        let is_restart = self.kind == Kind::Restart;
        let summary = if is_restart {
            summarize_restart(root, &self.files, millis)
        } else {
            summarize_update(root, &self.files, self.dependents, self.modules, millis)
        };
        let applied = Applied::new(self.kind, summary);
        applied.record(root);
    }
}
