//! One line of the feed. `src/dev/problems/schema.ts` reads it with zod, and its test holds the
//! two to the same names.

use serde::{Deserialize, Serialize};

/// What raised a problem.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Source {
    /// The linked intellij-svelte's own build, which `dev` runs when its sources change.
    FrameworkBuild,
    /// The plugin's Java or Kotlin code, which Gradle compiles.
    UserBuild,
    /// Getting an edit into the running IDE: the live apply, the hot-swap agent, held classes.
    HostSwap,
    /// The app's Node process ended or failed in the IDE.
    App,
    /// The app and the host in the IDE speak different protocol versions.
    Protocol,
    /// The module server of the app's Node process: an edit that failed to compile or to run.
    SvelteHot,
    /// The module server of web pages.
    WebHot,
    /// A dev server program that did not build again, so the old one keeps running.
    DevServer,
    /// An error the IDE logged that involves the plugin's classes, caught by the host in a `dev` run
    /// (`host/.../dev/errors/`): the detail holds the stack, a `Hint:` and, when the edit is
    /// mechanical, a `Fix:` line.
    IdeError,
}

/// How bad a problem is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Severity {
    /// The edit does not run.
    Error,
    /// The edit waits for a restart, and the old code keeps running.
    Warning,
}

/// Who the failure is the news of, which decides how the IDE tells it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Cause {
    /// An error in the developer's own sources, which the next successful build supersedes.
    Transient,
    /// The JVM cannot take the edit into a running IDE; only a restart runs it.
    Held,
    /// The dev server, the host or the agent itself broke.
    Internal,
    /// The plugin works but one of its files is not what its name says, or the like: advice that
    /// never stops anything.
    Advice,
}

impl Cause {
    /// The name that ties a balloon to its replacement and its clearing, on the wire to the IDE.
    pub const fn key(self) -> &'static str {
        match self {
            Self::Transient => "build",
            Self::Held => "held",
            Self::Internal => "internal",
            Self::Advice => "advice",
        }
    }

    /// The title of a problem of this kind that names nothing more.
    pub const fn title(self) -> &'static str {
        match self {
            Self::Transient => "Build error",
            Self::Held => "Hot swap held: restart needed",
            Self::Internal => "Dev server problem",
            Self::Advice => "Advice",
        }
    }

    /// How bad a problem of this kind is.
    pub const fn severity(self) -> Severity {
        match self {
            Self::Held | Self::Advice => Severity::Warning,
            Self::Transient | Self::Internal => Severity::Error,
        }
    }
}

/// Whether a line raises its problem or says it went away.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum State {
    /// The problem stands from now on.
    Raised,
    /// The problem of the same key went away.
    Recovered,
}

/// One line of the feed.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Problem {
    /// When it was written, as `YYYY-MM-DDTHH:MM:SS.mmmZ` (UTC), which sorts as text.
    pub time: String,
    /// The plugin's folder.
    pub plugin: String,
    /// What raised it.
    pub source: Source,
    /// How bad it is.
    pub severity: Severity,
    /// Who it is the news of.
    pub cause: Cause,
    /// One line, as the balloon's title.
    pub title: String,
    /// What went wrong, as the console prints it.
    pub detail: String,
    /// The file the detail names first.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub file: Option<String>,
    /// Its line, from 1.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub line: Option<u32>,
    /// Its column, from 1.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub column: Option<u32>,
    /// The compiler's code of the error, such as `TS2307`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    /// Whether it is raised or went away.
    pub state: State,
}

impl Problem {
    /// Whether `other` is news of the same problem: the same plugin, source and cause.
    pub fn is_same_key(&self, other: &Self) -> bool {
        self.plugin == other.plugin && self.source == other.source && self.cause == other.cause
    }
}
