//! The command line: which Node and CLI prepare the project, and the flags of `dev` handed on to them.

use std::ffi::OsString;
use std::path::PathBuf;

use crate::error::{Error, Result};

const USAGE: &str = "usage: host-hot --cli <dist/cli/main.js> [--node <node>] [--root <folder>] \
    [--ide <folder>] [--attach <plugins folder>] [--sandbox] [--open <folder>] [--no-hot-fields]";
const DEFAULT_NODE: &str = "node";

#[derive(Debug)]
pub(crate) struct Options {
    pub(crate) node: OsString,
    pub(crate) cli: PathBuf,
    /// The flags of `dev`, as the preparing child takes them.
    pub(crate) forwarded: Vec<OsString>,
    /// The end of the input asks the loop to hand over to the one that replaces it.
    pub(crate) is_supervised: bool,
    /// The loop replaces one whose sandbox IDE, or installed plugin, is still there.
    pub(crate) is_adopting: bool,
    /// A development run keeps each object's fields in one, so that they can be added to.
    pub(crate) is_hot_fields: bool,
}

fn usage(problem: &str) -> Error {
    Error::Failed(format!("{problem}\n{USAGE}"))
}

pub(crate) fn parse(arguments: impl IntoIterator<Item = OsString>) -> Result<Options> {
    let mut node = OsString::from(DEFAULT_NODE);
    let mut cli = None;
    let mut forwarded = Vec::new();
    let mut is_supervised = false;
    let mut is_adopting = false;
    let mut is_hot_fields = true;
    let mut remaining = arguments.into_iter();
    while let Some(argument) = remaining.next() {
        let is_switch = argument == "--sandbox";
        if is_switch {
            forwarded.push(argument);
            continue;
        }
        let is_supervision = argument == handover::SUPERVISED_FLAG;
        if is_supervision {
            is_supervised = true;
            continue;
        }
        let is_adoption = argument == handover::ADOPT_FLAG;
        if is_adoption {
            is_adopting = true;
            continue;
        }
        let is_plain = argument == "--no-hot-fields";
        if is_plain {
            is_hot_fields = false;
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
        is_supervised,
        is_adopting,
        is_hot_fields,
    })
}
