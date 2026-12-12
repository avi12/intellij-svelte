//! Tells the problem feed of an update the host could not run, and of the next one it ran.

use std::path::Path;

use problem_feed::{Cause, Feed, Report, Source};

const TITLE: &str = "Hot update failed: the old code keeps running";

/// The feed of the project served, under the name of the server that serves it.
pub(crate) struct Problems {
    feed: Feed,
    source: Source,
    /// Whether a failure of this run stands, so that a success writes only the news.
    is_raised: bool,
}

impl Problems {
    /// A run that starts knows nothing an earlier one of this server left standing.
    pub(crate) fn start(root: &Path, source: Source) -> Self {
        let feed = Feed::new(root);
        feed.recover_sources(&[source]);
        Self {
            feed,
            source,
            is_raised: false,
        }
    }

    pub(crate) fn failed(&mut self, message: &str) {
        self.feed.raise(&Report {
            source: self.source,
            cause: Cause::Transient,
            title: TITLE,
            detail: message,
        });
        self.is_raised = true;
    }

    pub(crate) fn applied(&mut self) {
        if std::mem::take(&mut self.is_raised) {
            self.feed.recover(self.source, Cause::Transient);
        }
    }
}
