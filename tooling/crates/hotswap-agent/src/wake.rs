//! Sleeping until a folder changes: a file-system watch with a long fallback, so an idle agent
//! wakes a few times a minute instead of twice a second.

use std::path::Path;
use std::sync::mpsc::{self, Receiver};
use std::time::Duration;

use notify::{RecommendedWatcher, RecursiveMode, Watcher};

use crate::exchange::{ALIVE_FILE, INTERVAL};

/// The longest an idle agent sleeps: shorter than the window `dev` takes the agent to be alive in.
pub(crate) const HEARTBEAT: Duration = Duration::from_secs(2);

/// What a thread sleeps on between looks at one folder.
pub(crate) struct Wake {
    events: Option<Receiver<()>>,
    _watcher: Option<RecommendedWatcher>,
}

impl Wake {
    /// Watches `folder`; without a working watch it falls back to looking every [`INTERVAL`].
    pub(crate) fn new(folder: &Path) -> Self {
        let (sender, events) = mpsc::channel();
        let watcher = notify::recommended_watcher(move |event: notify::Result<notify::Event>| {
            // The agent's own heartbeat must not wake it
            let is_own = event.as_ref().is_ok_and(|event| {
                !event.paths.is_empty()
                    && event
                        .paths
                        .iter()
                        .all(|path| path.file_name().is_some_and(|name| name == ALIVE_FILE))
            });
            if !is_own {
                // The receiver is gone once the thread ended
                sender.send(()).ok();
            }
        })
        .and_then(|mut watcher| {
            watcher.watch(folder, RecursiveMode::NonRecursive)?;
            Ok(watcher)
        })
        .ok();
        Self {
            events: watcher.is_some().then_some(events),
            _watcher: watcher,
        }
    }

    /// Returns at a change of the folder, or after the longest idle sleep.
    pub(crate) fn sleep(&self) {
        let Some(events) = &self.events else {
            std::thread::sleep(INTERVAL);
            return;
        };
        if events.recv_timeout(HEARTBEAT).is_ok() {
            // A burst of events is one look
            while events.try_recv().is_ok() {}
        }
    }
}
