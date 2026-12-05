//! Starting the children.

use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, ExitStatus, Stdio};

use crate::error::{Error, Result};
use crate::report::Report;

#[cfg(windows)]
const GRADLE_WRAPPER: &str = "gradlew.bat";
#[cfg(not(windows))]
const GRADLE_WRAPPER: &str = "gradlew";
/// Windows' `BELOW_NORMAL_PRIORITY_CLASS`, which a child's own children inherit.
#[cfg(windows)]
const BELOW_NORMAL: u32 = 0x4000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Priority {
    Normal,
    /// The processor is the developer's own IDE's first.
    Background,
}

#[derive(Debug, Clone, Copy)]
pub(crate) enum GradleTask {
    /// Rebuilds the plugin into the sandbox.
    PrepareSandbox,
    /// Builds the plugin's jar alone, without touching the sandbox the IDE runs.
    ComposedJar,
    RunIde,
}

impl GradleTask {
    pub(crate) const fn name(self) -> &'static str {
        match self {
            Self::PrepareSandbox => "prepareSandbox_runIde",
            Self::ComposedJar => "composedJar",
            Self::RunIde => "runIde",
        }
    }
}

#[cfg(windows)]
fn lower(command: &mut Command, priority: Priority) {
    use std::os::windows::process::CommandExt as _;
    let is_background = priority == Priority::Background;
    if is_background {
        command.creation_flags(BELOW_NORMAL);
    }
}

#[cfg(not(windows))]
fn lower(_command: &mut Command, _priority: Priority) {}

pub(crate) fn command(program: impl Into<OsString>, priority: Priority) -> Command {
    let mut command = Command::new(program.into());
    lower(&mut command, priority);
    command
}

fn started(command: &Command, source: std::io::Error) -> Error {
    Error::file(Path::new(command.get_program()), source)
}

/// Runs a child to its end with the console as its output.
pub(crate) fn pass_through(mut command: Command) -> Result<ExitStatus> {
    command.status().map_err(|source| started(&command, source))
}

pub(crate) fn spawn(mut command: Command) -> Result<Child> {
    command.spawn().map_err(|source| started(&command, source))
}

/// Runs a child to its end and gathers what it printed.
pub(crate) fn capture(mut command: Command) -> (bool, String) {
    match command.output() {
        Ok(output) => {
            let mut text = String::from_utf8_lossy(&output.stdout).into_owned();
            text.push_str(&String::from_utf8_lossy(&output.stderr));
            (output.status.success(), text)
        }
        Err(error) => (false, error.to_string()),
    }
}

/// A task of the host project's own Gradle wrapper. A background run asks the same priority of the
/// daemon every time, so that one daemon serves it.
pub(crate) fn gradle(report: &Report, task: GradleTask, priority: Priority) -> Command {
    let wrapper: PathBuf = report.host_directory.join(GRADLE_WRAPPER);
    let mut gradle = command(wrapper, priority);
    gradle.arg(task.name()).current_dir(&report.host_directory);
    // A supervised loop's input is how the CLI speaks to it, not Gradle's to read
    gradle.stdin(Stdio::null());
    let is_background = priority == Priority::Background;
    if is_background {
        gradle.arg("--priority=low");
    }
    gradle.args(
        report
            .properties
            .iter()
            .map(|(name, value)| format!("-P{name}={value}")),
    );
    if let Some(java_home) = &report.java_home {
        gradle.env("JAVA_HOME", java_home);
    }
    gradle
}
