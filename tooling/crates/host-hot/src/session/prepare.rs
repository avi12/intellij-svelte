//! The Node children: preparing the host project, and building a linked framework.

use std::path::PathBuf;
use std::process::Command;

use crate::build::output::prepare_failure;
use crate::build::process::{self, Priority};
use crate::error::Result;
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

/// Generates the host project again, in a fresh process that loads the config anew. Nothing when
/// that failed, which is printed.
pub(super) fn again(
    options: &Options,
    priority: Priority,
    previous: &Report,
) -> Result<Option<Report>> {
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
        return Ok(None);
    }
    read_and_remove(&file).map(Some)
}

/// Builds a linked framework, so a plugin never meets a source change its package does not have.
pub(super) fn framework(options: &Options, priority: Priority, script: &std::path::Path) {
    let (is_ok, output) = process::capture(node(options, priority, script));
    if is_ok {
        println!("Framework rebuilt");
    } else {
        println!("Framework build failed:\n{output}");
    }
}
