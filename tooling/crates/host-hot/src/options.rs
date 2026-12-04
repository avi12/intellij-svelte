//! The command line: which Node and CLI prepare the project, and the flags of `dev` handed on to them.

use std::ffi::OsString;
use std::path::PathBuf;

use crate::error::{Error, Result};

const USAGE: &str = "usage: host-hot --cli <dist/cli/main.js> [--node <node>] [--root <folder>] \
    [--ide <folder>] [--attach <plugins folder>] [--sandbox] [--open <folder>]";
const DEFAULT_NODE: &str = "node";

#[derive(Debug)]
pub(crate) struct Options {
    pub(crate) node: OsString,
    pub(crate) cli: PathBuf,
    /// The flags of `dev`, as the preparing child takes them.
    pub(crate) forwarded: Vec<OsString>,
}

fn usage(problem: &str) -> Error {
    Error::Failed(format!("{problem}\n{USAGE}"))
}

pub(crate) fn parse(arguments: impl IntoIterator<Item = OsString>) -> Result<Options> {
    let mut node = OsString::from(DEFAULT_NODE);
    let mut cli = None;
    let mut forwarded = Vec::new();
    let mut remaining = arguments.into_iter();
    while let Some(argument) = remaining.next() {
        let is_switch = argument == "--sandbox";
        if is_switch {
            forwarded.push(argument);
            continue;
        }
        let Some(value) = remaining.next() else {
            return Err(usage(&format!("{} needs a value", argument.display())));
        };
        match argument.to_str() {
            Some("--node") => node = value,
            Some("--cli") => cli = Some(PathBuf::from(value)),
            Some("--root" | "--ide" | "--attach" | "--open") => forwarded.extend([argument, value]),
            _ => return Err(usage(&format!("unknown argument {}", argument.display()))),
        }
    }
    let cli = cli.ok_or_else(|| usage("--cli is required"))?;
    Ok(Options {
        node,
        cli,
        forwarded,
    })
}
