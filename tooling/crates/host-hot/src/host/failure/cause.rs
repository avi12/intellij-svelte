//! How a failure is told to the developer: which of three kinds it is decides the balloon.

use crate::host::failure::{without_colors, Failure, Reason};

const LOCATION_PARTS: usize = 3;

/// Who the failure is the news of.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Cause {
    /// A build error in the developer's own sources, which the next successful build supersedes.
    Transient,
    /// The JVM cannot take the edit into a running IDE; only a restart runs it.
    Held,
    /// The dev server, the host or the agent itself broke.
    Internal,
}

impl Cause {
    /// The name that ties a balloon to its replacement and its clearing, on the wire.
    pub(crate) const fn key(self) -> &'static str {
        match self {
            Self::Transient => "build",
            Self::Held => "held",
            Self::Internal => "internal",
        }
    }

    /// The balloon's title for a failure of this kind that names nothing more.
    const fn title(self) -> &'static str {
        match self {
            Self::Transient => "Build error",
            Self::Held => "Hot swap held: restart needed",
            Self::Internal => "Dev server problem",
        }
    }
}

impl Reason {
    pub(crate) const fn cause(self) -> Cause {
        match self {
            Self::UserCodeFailed | Self::FrameworkBuildFailed => Cause::Transient,
            Self::ApiMissing
            | Self::RedefinitionUnsupported
            | Self::ClassesHeld
            | Self::BuildSettingsChanged
            | Self::DescriptorChanged
            | Self::HostMoved => Cause::Held,
            Self::ApplyFailed
            | Self::AgentUnavailable
            | Self::AgentSilent
            | Self::ReflectionDenied
            | Self::RedefinitionFailed
            | Self::HostSilent => Cause::Internal,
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
        let owner = source_file(&detail).map_or_else(
            || match self.reason {
                Reason::UserCodeFailed => "your Java or Kotlin code".to_owned(),
                _ => "the linked intellij-svelte".to_owned(),
            },
            str::to_owned,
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

/// The file a compiler line starts with: `path:6:10 - error ...` or `path(6,10): error ...`.
fn source_file(line: &str) -> Option<&str> {
    let token = line.split_whitespace().next()?;
    let is_number = |text: &str| !text.is_empty() && text.bytes().all(|byte| byte.is_ascii_digit());
    if let Some((file, place)) = token.split_once('(') {
        let is_place = place
            .trim_end_matches(['.', ':'])
            .trim_end_matches(')')
            .split(',')
            .all(is_number);
        return (is_place && !file.is_empty()).then_some(file);
    }
    let mut parts = token.trim_end_matches(':').rsplitn(LOCATION_PARTS, ':');
    let column = parts.next()?;
    let row = parts.next()?;
    let file = parts.next()?;
    (is_number(column) && is_number(row) && !file.is_empty()).then_some(file)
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
    fn a_windows_path_keeps_its_drive() {
        assert_eq!(source_file(r"C:\a\b.kt:12:3: error"), Some(r"C:\a\b.kt"));
    }

    #[test]
    fn the_other_kinds_have_fixed_titles() {
        let held = Failure::new(Reason::ClassesHeld, "p.A");
        assert_eq!(held.title(), "Hot swap held: restart needed");
        let internal = Failure::new(Reason::HostSilent, "x");
        assert_eq!(internal.title(), "Dev server problem");
    }
}
