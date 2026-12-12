//! The command line: what to run, what is rebuilt, and the arguments handed to the server. The
//! flags of `dev` that exclude each other are refused here, before anything is prepared.

use std::ffi::OsString;
use std::path::{Path, PathBuf};

use crate::error::{Error, Result};

#[cfg(test)]
mod tests;

const USAGE: &str = "usage: intellij-dev <dev|pages> --server <program> [--workspace <folder> \
    [--rebuild-server] [--rebuild-self]] -- <the server's arguments>";
const EXCLUSIVE_FLAGS: &str = "--sandbox and --attach exclude each other: pass the one you mean";
const OPEN_WITHOUT_SANDBOX: &str =
    "--open picks the project of a sandbox IDE: add --sandbox, or open the project in your own IDE";
const SEPARATOR: &str = "--";
/// Marks a run that takes over from the one it replaces.
const SUCCESSOR: &str = "--successor";
/// Names the pid of the first process of the run, which every successor reports to.
const ANCHOR: &str = "--anchor";
const SANDBOX: &str = "--sandbox";
const ATTACH: &str = "--attach";
const OPEN: &str = "--open";
/// The flags of the dev loop that take a value, which is never read as a flag.
const VALUED_LOOP_FLAGS: [&str; 6] = ["--node", "--cli", "--root", "--ide", ATTACH, OPEN];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Mode {
    /// The dev loop of the host.
    Dev,
    /// The server of web view pages.
    Pages,
}

impl Mode {
    /// The package the server of this mode is built from.
    pub(crate) const fn server_package(self) -> &'static str {
        match self {
            Self::Dev => "host-hot",
            Self::Pages => "web-hot",
        }
    }
}

/// Whether a program is built anew when its sources are edited.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub(crate) enum Upkeep {
    #[default]
    Kept,
    Rebuilt,
}

/// How this run came to be.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub(crate) enum Origin {
    #[default]
    Launched,
    /// It takes over from the run it replaces.
    Successor,
}

#[derive(Debug)]
pub(crate) struct Options {
    pub(crate) mode: Mode,
    pub(crate) server: PathBuf,
    /// The framework's Rust workspace; absent for an installed package, which never changes.
    workspace: Option<PathBuf>,
    pub(crate) server_upkeep: Upkeep,
    pub(crate) own_upkeep: Upkeep,
    pub(crate) origin: Origin,
    /// The first process of the run, named once it has a successor.
    pub(crate) anchor: Option<u32>,
    pub(crate) server_arguments: Vec<OsString>,
    arguments: Vec<OsString>,
}

impl Options {
    /// The plugin's folder, when the server's arguments name one.
    pub(crate) fn plugin_root(&self) -> Option<&Path> {
        let mut arguments = self.server_arguments.iter();
        arguments.find(|argument| *argument == "--root")?;
        arguments.next().map(Path::new)
    }
    /// The workspace to watch, when anything is built from it.
    pub(crate) fn watched_workspace(&self) -> Option<&Path> {
        let is_rebuilding = [self.server_upkeep, self.own_upkeep].contains(&Upkeep::Rebuilt);
        self.workspace.as_deref().filter(|_| is_rebuilding)
    }

    /// The command line of the build that replaces this run.
    pub(crate) fn successor_arguments(&self) -> Vec<OsString> {
        let mut arguments = self.arguments.clone();
        let is_first = self.origin == Origin::Launched;
        if is_first {
            let named = [
                OsString::from(SUCCESSOR),
                OsString::from(ANCHOR),
                std::process::id().to_string().into(),
            ];
            arguments.splice(1.min(arguments.len())..1.min(arguments.len()), named);
        }
        arguments
    }

    /// The run's first process: this one when it was launched, else the one the arguments name.
    pub(crate) fn anchor_pid(&self) -> Option<u32> {
        match self.origin {
            Origin::Launched => Some(std::process::id()),
            Origin::Successor => self.anchor,
        }
    }
}

fn usage(problem: &str) -> Error {
    Error::Usage(format!("{problem}\n{USAGE}"))
}

/// Refuses flags of `dev` that cannot be honoured.
fn check_loop_flags(arguments: &[OsString]) -> Result<()> {
    let mut flags = Vec::new();
    let mut remaining = arguments.iter().filter_map(|argument| argument.to_str());
    while let Some(flag) = remaining.next() {
        flags.push(flag);
        if VALUED_LOOP_FLAGS.contains(&flag) {
            remaining.next();
        }
    }
    let is_sandbox = flags.contains(&SANDBOX);
    let is_exclusive = is_sandbox && flags.contains(&ATTACH);
    if is_exclusive {
        return Err(Error::Usage(EXCLUSIVE_FLAGS.to_owned()));
    }
    let is_open_without_sandbox = !is_sandbox && flags.contains(&OPEN);
    if is_open_without_sandbox {
        return Err(Error::Usage(OPEN_WITHOUT_SANDBOX.to_owned()));
    }
    Ok(())
}

pub(crate) fn parse(arguments: Vec<OsString>) -> Result<Options> {
    let mut remaining = arguments.iter();
    let mode = match remaining.next().and_then(|found| found.to_str()) {
        Some("dev") => Mode::Dev,
        Some("pages") => Mode::Pages,
        _ => return Err(usage("the first argument is dev or pages")),
    };
    let mut server = None;
    let mut workspace = None;
    let mut server_upkeep = Upkeep::default();
    let mut own_upkeep = Upkeep::default();
    let mut origin = Origin::default();
    let mut anchor = None;
    while let Some(argument) = remaining.next() {
        let mut path = || {
            let found = remaining.next().map(PathBuf::from);
            found.ok_or_else(|| usage(&format!("{} needs a value", argument.display())))
        };
        match argument.to_str() {
            Some(SEPARATOR) => break,
            Some(SUCCESSOR) => origin = Origin::Successor,
            Some(ANCHOR) => anchor = path()?.to_str().and_then(|pid| pid.parse().ok()),
            Some("--rebuild-server") => server_upkeep = Upkeep::Rebuilt,
            Some("--rebuild-self") => own_upkeep = Upkeep::Rebuilt,
            Some("--server") => server = Some(path()?),
            Some("--workspace") => workspace = Some(path()?),
            _ => return Err(usage(&format!("unknown argument {}", argument.display()))),
        }
    }
    let server_arguments: Vec<OsString> = remaining.cloned().collect();
    let is_dev_loop = mode == Mode::Dev;
    if is_dev_loop {
        check_loop_flags(&server_arguments)?;
    }
    Ok(Options {
        mode,
        server: server.ok_or_else(|| usage("--server is required"))?,
        workspace,
        server_upkeep,
        own_upkeep,
        origin,
        anchor,
        server_arguments,
        arguments,
    })
}
