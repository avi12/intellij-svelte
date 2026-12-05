//! The Node children: preparing the host project, and building a linked framework.

use std::path::PathBuf;
use std::process::Command;

use crate::build::output::{gradle_failure, prepare_failure};
use crate::build::process::{self, Priority};
use crate::contract::USER_CODE_FAILURE;
use crate::error::Result;
use crate::host::failure::{Failure, Reason};
use crate::options::Options;
use crate::report::{self, Report};

fn report_file() -> PathBuf {
    std::env::temp_dir().join(format!("host-hot-{}.json", std::process::id()))
}

fn node(options: &Options, priority: Priority, script: &std::path::Path) -> Command {
    let mut command = process::command(options.node.clone(), priority);
    command.arg(script);
    command
}

fn read_and_remove(file: &std::path::Path) -> Result<Report> {
    let found = report::read(file);
    // A report left behind is only a file in the temporary folder
    let _ = std::fs::remove_file(file);
    found
}

/// The first preparation of a run, which says itself what it does and what went wrong.
pub(super) fn initial(options: &Options, priority: Priority) -> Result<Option<Report>> {
    let file = report_file();
    let mut command = node(options, priority, &options.cli);
    command
        .arg("dev")
        .args(&options.forwarded)
        .arg("--report")
        .arg(&file);
    if !process::pass_through(command)?.success() {
        return Ok(None);
    }
    read_and_remove(&file).map(Some)
}

/// What a `prepare` that did not finish says of the developer's own Java or Kotlin code; nothing
/// for a failure of another kind.
fn user_code_failure(output: &str) -> Option<Failure> {
    let is_user_code = output.contains(USER_CODE_FAILURE);
    is_user_code.then(|| Failure::new(Reason::UserCodeFailed, gradle_failure(output)))
}

/// What became of preparing again.
pub(super) enum Prepared {
    Ready(Box<Report>),
    /// The developer's code did not build, which the IDE is to be told.
    UserCode(Failure),
    /// Failed otherwise, which is printed.
    Failed,
}

/// Generates the host project again, in a fresh process that loads the config anew.
pub(super) fn again(options: &Options, priority: Priority, previous: &Report) -> Result<Prepared> {
    let file = report_file();
    let mut command = node(options, priority, &options.cli);
    command
        .args(["prepare", "--dev", "--root"])
        .arg(&previous.sources.root);
    if let Some(ide_home) = &previous.ide_home {
        command.arg("--ide").arg(ide_home);
    }
    if let Some(plugins) = &previous.plugins_folder {
        command.arg("--attach").arg(plugins);
    }
    command.arg("--report").arg(&file);
    let (is_ok, output) = process::capture(command);
    if !is_ok {
        eprintln!(
            "Host not regenerated, the IDE keeps the previous one:\n{}",
            prepare_failure(&output)
        );
        return Ok(user_code_failure(&output).map_or(Prepared::Failed, Prepared::UserCode));
    }
    read_and_remove(&file).map(|report| Prepared::Ready(Box::new(report)))
}

/// Builds a linked framework, so a plugin never meets a source change its package does not have.
pub(super) fn framework(
    options: &Options,
    priority: Priority,
    script: &std::path::Path,
) -> Option<Failure> {
    let (is_ok, output) = process::capture(node(options, priority, script));
    if is_ok {
        println!("Framework rebuilt");
        return None;
    }
    println!("Framework build failed:\n{output}");
    Some(framework_failure(&output))
}

/// What the IDE is told of a framework that did not build: the first line that names the error.
fn framework_failure(output: &str) -> Failure {
    let named = output
        .lines()
        .find(|line| line.to_ascii_lowercase().contains("error"));
    let detail = named
        .or_else(|| output.lines().rfind(|line| !line.trim().is_empty()))
        .unwrap_or("no output")
        .trim();
    Failure::new(Reason::FrameworkBuildFailed, detail)
}

#[cfg(test)]
mod tests {
    use crate::contract::USER_CODE_FAILURE;
    use crate::host::failure::Reason;
    use crate::session::prepare::{framework_failure, user_code_failure};

    #[test]
    fn a_failed_framework_build_is_a_notice_that_names_the_error() {
        let found =
            framework_failure("tsrs\nerror TS2307: Cannot find module '@webgpu/types'\n1 file");
        assert_eq!(found.reason, Reason::FrameworkBuildFailed);
        assert_eq!(
            found.detail,
            "error TS2307: Cannot find module '@webgpu/types'"
        );
    }

    #[test]
    fn only_a_failure_of_the_developers_code_becomes_a_notice() {
        let output = format!(
            "* What went wrong:\nCould not resolve com.example:missing:1.\nError: {USER_CODE_FAILURE}"
        );
        let reason = user_code_failure(&output).map(|failure| failure.reason);
        assert_eq!(reason, Some(Reason::UserCodeFailed));
        assert_eq!(user_code_failure("Error: a config key is wrong"), None);
    }
}
