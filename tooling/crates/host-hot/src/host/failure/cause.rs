//! How a failure is told to the developer: which of three kinds it is decides the balloon, and
//! what raised it its line in the problem feed.

use crate::host::failure::{without_colors, Failure, Reason};

pub(crate) use problem_feed::Cause;
use problem_feed::{locate, Source};

impl Reason {
    pub(crate) const fn cause(self) -> Cause {
        match self {
            Self::UserCodeFailed | Self::FrameworkBuildFailed | Self::HostBuildFailed => {
                Cause::Transient
            }
            Self::ApiMissing
            | Self::RedefinitionUnsupported
            | Self::ClassesHeld
            | Self::BuildSettingsChanged
            | Self::DescriptorChanged
            | Self::HostMoved
            | Self::PluginNotLoaded => Cause::Held,
            Self::ApplyFailed
            | Self::AgentUnavailable
            | Self::AgentSilent
            | Self::RedefinitionFailed
            | Self::HostSilent => Cause::Internal,
        }
    }

    /// What raised it, in the problem feed.
    pub(crate) const fn source(self) -> Source {
        match self {
            Self::UserCodeFailed => Source::UserBuild,
            Self::FrameworkBuildFailed => Source::FrameworkBuild,
            _ => Source::HostSwap,
        }
    }
}

impl Failure {
    pub(crate) const fn cause(&self) -> Cause {
        self.reason.cause()
    }

    /// The balloon's title: a build error names the file that has it.
    pub(crate) fn title(&self) -> String {
        let cause = self.cause();
        let is_cause_cause_transient_unmatched = cause != Cause::Transient;
        if is_cause_cause_transient_unmatched {
            return cause.title().to_owned();
        }
        let detail = without_colors(&self.detail);
        let owner = locate(&detail).map_or_else(
            || match self.reason {
                Reason::UserCodeFailed => "your Java or Kotlin code".to_owned(),
                _ => "the linked intellij-svelte".to_owned(),
            },
            |place| place.file,
        );
        format!("{} in {owner}", cause.title())
    }

    /// What a build error says: the first error line and the one step; it clears itself.
    pub(crate) fn build_text(&self) -> String {
        format!(
            "{}\nThe IDE keeps running the old code. Fix the error and save: this goes away once the build succeeds.",
            without_colors(&self.detail).trim()
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_reason_has_the_kind_that_decides_its_balloon() {
        assert_eq!(Reason::FrameworkBuildFailed.cause(), Cause::Transient);
        assert_eq!(Reason::UserCodeFailed.cause(), Cause::Transient);
        assert_eq!(Reason::ClassesHeld.cause(), Cause::Held);
        assert_eq!(Reason::HostSilent.cause(), Cause::Internal);
    }

    #[test]
    fn a_build_error_is_titled_with_its_file() {
        let detail = "src/app/surround.ts:6:10 - error TS2305: Module x has no export y";
        let failure = Failure::new(Reason::FrameworkBuildFailed, detail);
        assert_eq!(failure.title(), "Build error in src/app/surround.ts");
        assert!(failure.build_text().starts_with(detail));
        let paren = Failure::new(Reason::FrameworkBuildFailed, "a/b.ts(6,10): error TS1");
        assert_eq!(paren.title(), "Build error in a/b.ts");
        let none = Failure::new(Reason::UserCodeFailed, "Could not resolve x");
        assert_eq!(none.title(), "Build error in your Java or Kotlin code");
    }

    #[test]
    fn the_other_kinds_have_fixed_titles() {
        let held = Failure::new(Reason::ClassesHeld, "p.A");
        assert_eq!(held.title(), "Hot swap held: restart needed");
        let internal = Failure::new(Reason::HostSilent, "x");
        assert_eq!(internal.title(), "Dev server problem");
    }
}
