//! What the developer is told in the IDE, and when: a build error only once it lasts, one balloon
//! that is replaced and clears itself, and a held or internal failure until a later swap makes it moot.

use std::time::{Duration, Instant};

use problem_feed::{Report, Source};

use crate::error::Result;
use crate::host::failure::{ide_build, without_colors, Cause, Failure, Ide, NOTICE_TITLE};
use crate::host::live_apply::{notify, Notice, Timing, TIMING};
use crate::session::Session;

/// A host that does not read a notice soon is not running, and the console already said it.
const NOTICE_TIMING: Timing = Timing {
    receipt: Duration::from_secs(2),
    ..TIMING
};

/// How long a build error stays only in the console: a file mid-edit fails for a few seconds and
/// the next save builds again.
pub(super) const BUILD_ERROR_DELAY: Duration = Duration::from_secs(10);

/// What this program tells of in the problem feed; the app's news comes through it too.
pub(super) const SOURCES: [Source; 5] = [
    Source::FrameworkBuild,
    Source::UserBuild,
    Source::HostSwap,
    Source::App,
    Source::Protocol,
];
/// The sources whose errors a successful build supersedes.
const BUILD_SOURCES: [Source; 2] = [Source::FrameworkBuild, Source::UserBuild];

/// The build error that stands, and what of it the IDE shows.
pub(super) struct BuildError {
    failure: Failure,
    since: Instant,
    shown: Option<Failure>,
}

impl BuildError {
    /// Whether the balloon is to be raised or updated at `now`.
    fn is_due(&self, now: Instant) -> bool {
        let is_lasting = now.saturating_duration_since(self.since) >= BUILD_ERROR_DELAY;
        is_lasting && self.shown.as_ref() != Some(&self.failure)
    }

    /// When the balloon is due, if it is still to be raised or updated: the loop wakes then, so
    /// a lasting error shows on time even when nothing else happens.
    fn due(&self) -> Option<Instant> {
        let is_shown = self.shown.as_ref() == Some(&self.failure);
        (!is_shown).then(|| self.since + BUILD_ERROR_DELAY)
    }
}

impl Session<'_> {
    /// Says a failure: the console now, the IDE by what kind it is.
    pub(super) fn say_failure(&mut self, failure: &Failure) -> Result<()> {
        self.problems.raise(&Report {
            source: failure.reason.source(),
            cause: failure.cause(),
            title: &failure.title(),
            detail: &without_colors(&failure.detail),
        });
        let is_failure_cause_cause = failure.cause() == Cause::Transient;
        if is_failure_cause_cause {
            eprintln!("{}: {}", failure.title(), failure.build_text());
            let since = self
                .build_error
                .as_ref()
                .map_or_else(Instant::now, |held| held.since);
            let shown = self.build_error.take().and_then(|held| held.shown);
            self.build_error = Some(BuildError {
                failure: failure.clone(),
                since,
                shown,
            });
            return Ok(());
        }
        let ide = if self.report.plugins_folder.is_some() {
            Ide::Attached
        } else {
            Ide::Sandbox
        };
        let text = failure.message(&ide_build(self.report.ide_home.as_deref()), ide);
        eprintln!("{NOTICE_TITLE}: {text}");
        let notice = Notice {
            key: failure.cause().key(),
            is_clear: false,
            title: &failure.title(),
            text: &text,
        };
        notify(&self.report.exchange, notice, NOTICE_TIMING)?;
        self.standing = Some(failure.cause());
        Ok(())
    }

    /// When the build error's balloon is due, for the loop's wait.
    pub(super) fn build_error_due(&self) -> Option<Instant> {
        self.build_error.as_ref().and_then(BuildError::due)
    }

    /// Raises the balloon of a build error that has lasted, and updates it when the error changed.
    pub(super) fn show_lasting_build_error(&mut self) -> Result<()> {
        let Some(error) = self
            .build_error
            .as_ref()
            .filter(|error| error.is_due(Instant::now()))
        else {
            return Ok(());
        };
        let failure = error.failure.clone();
        let notice = Notice {
            key: Cause::Transient.key(),
            is_clear: false,
            title: &failure.title(),
            text: &failure.build_text(),
        };
        notify(&self.report.exchange, notice, NOTICE_TIMING)?;
        if let Some(error) = self.build_error.as_mut() {
            error.shown = Some(failure);
        }
        Ok(())
    }

    /// A build that succeeds supersedes its error: the console says so, the balloon goes away.
    pub(super) fn build_recovered(&mut self) -> Result<()> {
        let Some(error) = self.build_error.take() else {
            return Ok(());
        };
        println!("Build recovered");
        self.problems.recover_sources(&BUILD_SOURCES);
        if error.shown.is_some() {
            self.clear_notice(Cause::Transient)?;
        }
        Ok(())
    }

    /// A swap that took the host makes the held or internal failure moot.
    pub(super) fn clear_standing(&mut self) -> Result<()> {
        match self.standing.take() {
            Some(cause) => {
                self.problems.recover(Source::HostSwap, cause);
                self.clear_notice(cause)
            }
            None => Ok(()),
        }
    }

    fn clear_notice(&self, cause: Cause) -> Result<()> {
        let notice = Notice {
            key: cause.key(),
            is_clear: true,
            title: "",
            text: "",
        };
        notify(&self.report.exchange, notice, NOTICE_TIMING)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::host::failure::Reason;

    fn error(shown: Option<Failure>, age: Duration) -> BuildError {
        BuildError {
            failure: Failure::new(Reason::FrameworkBuildFailed, "a.ts:1:1 - error"),
            since: Instant::now().checked_sub(age).unwrap(),
            shown,
        }
    }

    #[test]
    fn a_build_error_waits_for_the_delay_before_a_balloon() {
        let young = error(None, Duration::from_secs(1));
        assert!(!young.is_due(Instant::now()));
        let lasting = error(None, BUILD_ERROR_DELAY + Duration::from_secs(1));
        assert!(lasting.is_due(Instant::now()));
    }

    #[test]
    fn a_shown_error_is_updated_only_when_it_changed() {
        let old = BUILD_ERROR_DELAY + Duration::from_secs(1);
        let same = Failure::new(Reason::FrameworkBuildFailed, "a.ts:1:1 - error");
        assert!(!error(Some(same), old).is_due(Instant::now()));
        let other = Failure::new(Reason::FrameworkBuildFailed, "b.ts:2:2 - error");
        assert!(error(Some(other), old).is_due(Instant::now()));
    }

    #[test]
    fn the_loop_wakes_when_a_balloon_is_due_and_not_after_it_is_shown() {
        let young = error(None, Duration::from_secs(1));
        let due = young.due().unwrap();
        assert!(due > Instant::now());
        assert_eq!(due, young.since + BUILD_ERROR_DELAY);
        let same = Failure::new(Reason::FrameworkBuildFailed, "a.ts:1:1 - error");
        assert!(error(Some(same), Duration::ZERO).due().is_none());
    }
}
