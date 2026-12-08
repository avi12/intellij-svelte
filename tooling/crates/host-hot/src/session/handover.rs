//! Handing a run over to a rebuilt loop. The CLI ends the input of a supervised loop to ask it to
//! go; the sandbox IDE stays, and the loop that follows watches it.

use std::io::Read as _;
use std::process::{Child, ExitStatus};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use crate::error::{Error, Result};
use crate::jvm::attach::ide::{is_agent_alive, is_lock_held};
use crate::report::Report;

/// The sandbox IDE of a run, if it has one.
pub(super) enum Sandbox {
    Absent,
    /// Started by this loop, as a process of its own that outlives it.
    Spawned(Child),
    /// Started by a loop this one replaced: only the IDE itself says whether it runs.
    Adopted,
}

/// How a sandbox ended; no status for one that was adopted.
pub(super) struct Ended(pub(super) Option<ExitStatus>);

/// Whether the IDE's own agent runs, which one that is still being built does not.
pub(super) fn is_agent_running(report: &Report) -> bool {
    is_agent_alive(&report.exchange) || is_lock_held(&report.exchange)
}

impl Sandbox {
    pub(super) fn ended(&mut self, report: &Report) -> Result<Option<Ended>> {
        match self {
            Self::Absent => Ok(None),
            Self::Spawned(child) => {
                let status = child
                    .try_wait()
                    .map_err(|source| Error::file(&report.host_directory, source))?;
                Ok(status.map(|status| Ended(Some(status))))
            }
            Self::Adopted => Ok((!is_agent_running(report)).then_some(Ended(None))),
        }
    }

    /// Whether the loop that follows can tell that this sandbox runs.
    fn can_be_adopted(&self, report: &Report) -> bool {
        matches!(self, Self::Absent) || is_agent_running(report)
    }
}

/// What a loop serves beside the files: its sandbox, and the ask to hand it over.
pub(super) struct Run {
    pub(super) sandbox: Sandbox,
    requested: Arc<AtomicBool>,
}

impl Run {
    pub(super) fn new(sandbox: Sandbox, is_supervised: bool) -> Self {
        Self {
            sandbox,
            requested: requested(is_supervised),
        }
    }

    /// Whether the loop is to go now, leaving the sandbox to the one that follows.
    pub(super) fn is_handed_over(&self, report: &Report) -> bool {
        self.requested.load(Ordering::Acquire) && self.sandbox.can_be_adopted(report)
    }
}

/// Set once the input of a supervised loop ends; never set for another.
fn requested(is_supervised: bool) -> Arc<AtomicBool> {
    let requested = Arc::new(AtomicBool::new(false));
    if is_supervised {
        let ended = Arc::clone(&requested);
        std::thread::spawn(move || {
            let mut buffer = [0; 64];
            // Nothing is ever written: only the end counts, and a failed read ends it too
            while std::io::stdin()
                .read(&mut buffer)
                .is_ok_and(|count| count > 0)
            {}
            ended.store(true, Ordering::Release);
        });
    }
    requested
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::Ordering;

    use crate::session::handover::requested;

    #[test]
    fn an_unsupervised_loop_is_never_asked_to_hand_over() {
        assert!(!requested(false).load(Ordering::Acquire));
    }
}
