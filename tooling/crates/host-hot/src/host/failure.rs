//! Why an edit could not get into the running IDE, and what to tell the developer. The IDE keeps
//! the old code then: nothing is reloaded or restarted for them.

use std::path::Path;

use serde::de::value::{Error as ValueError, StrDeserializer};
use serde::Deserialize;

const BUILD_FILE: &str = "build.txt";
/// The one refusal of the agent that is no failure.
const PLUGIN_NOT_LOADED: &str = "pluginNotLoaded";
mod cause;
pub(crate) use cause::Cause;

pub(crate) const NOTICE_TITLE: &str = "Hot swap did not happen";

/// The reasons, by the names the host (`dev/compat/SwapFailure.kt`) and the agent
/// (`tooling/crates/hotswap-agent`) write.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum Reason {
    ApiMissing,
    ApplyFailed,
    AgentUnavailable,
    AgentSilent,
    RedefinitionUnsupported,
    RedefinitionFailed,
    HostSilent,
    ClassesHeld,
    BuildSettingsChanged,
    DescriptorChanged,
    UserCodeFailed,
    FrameworkBuildFailed,
    /// The host's Kotlin did not compile: the IDE keeps the host (and `dev` the app) it runs.
    HostBuildFailed,
    HostMoved,
}

impl Reason {
    const fn what(self) -> &'static str {
        match self {
            Self::ApiMissing => "this IDE build lacks an API the live apply calls",
            Self::ApplyFailed => "applying the edit failed in this IDE build",
            Self::AgentUnavailable => "the hot-swap agent did not start in the IDE",
            Self::AgentSilent => "the hot-swap agent did not answer",
            Self::RedefinitionUnsupported => "the IDE's Java runtime cannot redefine the classes",
            Self::RedefinitionFailed => "redefining the classes failed",
            Self::HostSilent => "the running host did not answer",
            Self::ClassesHeld => "some classes cannot be swapped into a running IDE",
            Self::BuildSettingsChanged => "files read only as the plugin loads changed",
            Self::DescriptorChanged => "the descriptor the IDE read at start is out of date",
            Self::UserCodeFailed => "your Java or Kotlin code did not compile or resolve",
            Self::FrameworkBuildFailed => "the linked intellij-svelte did not build",
            Self::HostBuildFailed => "the host does not compile",
            Self::HostMoved => "the host's classes moved to another package",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub(crate) struct Failure {
    pub(crate) reason: Reason,
    pub(crate) detail: String,
}

/// Whose IDE it is.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Ide {
    Sandbox,
    Attached,
}

impl Failure {
    /// What waits and why, in one line, for the status file: the reason, then the first of the detail.
    pub(crate) fn summary(&self) -> String {
        let first = self.detail.lines().next().unwrap_or_default();
        format!("{}: {first}", self.reason.what())
    }

    pub(crate) fn new(reason: Reason, detail: impl Into<String>) -> Self {
        Self {
            reason,
            detail: detail.into(),
        }
    }

    /// The running IDE holds a host nothing more can be applied to: contributions would name
    /// classes of the other package.
    pub(crate) fn is_host_moved(&self) -> bool {
        self.reason == Reason::HostMoved
    }

    /// Whether some classes arrived and the rest wait: the IDE runs neither the old host nor the new.
    pub(crate) fn is_partial(&self) -> bool {
        self.reason == Reason::ClassesHeld
    }

    /// What the agent answered after `failed`; nothing when the plugin is merely not loaded yet,
    /// which is no failure of the build.
    pub(crate) fn of_agent(said: &str) -> Option<Self> {
        let (name, detail) = said.split_once(' ').unwrap_or((said, ""));
        let is_not_loaded = name == PLUGIN_NOT_LOADED;
        if is_not_loaded {
            return None;
        }
        let parsed = Reason::deserialize(StrDeserializer::<ValueError>::new(name));
        Some(parsed.map_or_else(
            |_| Self::new(Reason::RedefinitionFailed, said),
            |reason| Self::new(reason, detail),
        ))
    }

    /// What failed, in which build, and the exact step.
    pub(crate) fn message(&self, build: &str, ide: Ide) -> String {
        // The IDE keeps running the old classes until it restarts, whatever `dev` does
        let restart = match ide {
            Ide::Sandbox => "restart the IDE yourself when convenient: stop `dev` (Ctrl+C) and run it again",
            Ide::Attached => {
                "restart the IDE yourself when convenient: quit it, wait for `dev` to say the new host is installed, then start it"
            }
        };
        // The developer's own error needs no restart: the next save builds again
        let step = match self.reason {
            Reason::UserCodeFailed | Reason::FrameworkBuildFailed | Reason::HostBuildFailed => {
                "fix the error and save"
            }
            Reason::HostMoved if ide == Ide::Sandbox => "close the test IDE and run `dev` again",
            _ => restart,
        };
        let kept = if self.is_partial() {
            "The rest was applied; the IDE keeps running the old version of these classes."
        } else {
            "The IDE keeps running the old code."
        };
        let is_cause_cause_internal = self.cause() == Cause::Internal;
        let who = if is_cause_cause_internal {
            "Dev server problem: "
        } else {
            ""
        };
        format!(
            "{who}{} ({}). IDE build {build}. {kept} To run the updated code: {step}.",
            self.reason.what(),
            without_colors(&self.detail)
        )
    }
}

/// The text of a build tool without its terminal colour codes, which a notification prints as they
/// are.
pub(crate) fn without_colors(text: &str) -> String {
    let mut pieces = text.split('\u{1b}');
    let mut plain = pieces.next().unwrap_or_default().to_owned();
    for piece in pieces {
        let after_code = piece
            .strip_prefix('[')
            .and_then(|code| code.split_once(|part: char| part.is_ascii_alphabetic()));
        plain.push_str(after_code.map_or(piece, |(_, after)| after));
    }
    plain
}

/// The build of the IDE at `ide_home`, as its `build.txt` says it.
pub(crate) fn ide_build(ide_home: Option<&Path>) -> String {
    ide_home
        .and_then(|home| std::fs::read_to_string(home.join(BUILD_FILE)).ok())
        .map_or_else(|| "unknown".to_owned(), |build| build.trim().to_owned())
}

#[cfg(test)]
mod tests;
