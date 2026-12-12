//! What the programs of a run were last built from, and building them again.

use std::path::{Path, PathBuf};
use std::time::SystemTime;

use problem_feed::{Cause, Feed, Report, Source};

use crate::command::{Options, Upkeep};
use crate::sources::{built_program, own_inputs};

pub(super) const OWN: &str = env!("CARGO_PKG_NAME");

fn modified(file: &Path) -> Option<SystemTime> {
    std::fs::metadata(file).ok()?.modified().ok()
}

/// Tells the console and the plugin's problem feed that a dev server program did not build.
fn say_kept(options: &Options, package: &str) {
    let detail = format!("{package} did not build: the one that runs is kept");
    eprintln!("{detail}");
    let Some(root) = options.plugin_root() else {
        return;
    };
    Feed::new(root).raise(&Report {
        source: Source::DevServer,
        cause: Cause::Internal,
        title: "Dev server did not build",
        detail: &detail,
    });
}

/// Says the dev server programs build again, which ends the problem `say_kept` raised.
fn say_built(options: &Options) {
    if let Some(root) = options.plugin_root() {
        Feed::new(root).recover(Source::DevServer, Cause::Internal);
    }
}

/// What a build made anew.
pub(super) enum Rebuilt {
    Nothing,
    Server,
    /// This program, at this path.
    Own(PathBuf),
}

pub(super) struct Builds<'a, C> {
    options: &'a Options,
    cargo: C,
    server_time: Option<SystemTime>,
    /// The hash of this program's sources, when it rebuilds itself.
    own_inputs: Option<u64>,
}

impl<'a, C: FnMut(&str) -> bool> Builds<'a, C> {
    pub(super) fn new(options: &'a Options, cargo: C) -> Self {
        let is_self_rebuilt = options.own_upkeep == Upkeep::Rebuilt;
        let workspace = options.watched_workspace().filter(|_| is_self_rebuilt);
        Self {
            options,
            cargo,
            server_time: modified(&options.server),
            own_inputs: workspace.map(own_inputs),
        }
    }

    /// Whether the server was built anew.
    fn server(&mut self) -> bool {
        let is_kept = self.options.server_upkeep == Upkeep::Kept;
        if is_kept {
            return false;
        }
        let package = self.options.mode.server_package();
        if !(self.cargo)(package) {
            say_kept(self.options, package);
            return false;
        }
        say_built(self.options);
        let time = modified(&self.options.server);
        let is_new = time != self.server_time;
        self.server_time = time;
        is_new
    }

    /// This program built anew, when its sources differ.
    fn own(&mut self) -> Option<PathBuf> {
        let previous = self.own_inputs?;
        let workspace = self.options.watched_workspace()?;
        let inputs = own_inputs(workspace);
        let is_unchanged = inputs == previous;
        if is_unchanged {
            return None;
        }
        self.own_inputs = Some(inputs);
        let program = built_program(workspace, OWN);
        match handover::rebuild(&program, || (self.cargo)(OWN)) {
            Ok(true) => {
                say_built(self.options);
                Some(program)
            }
            Ok(false) => {
                say_kept(self.options, OWN);
                None
            }
            Err(error) => {
                eprintln!("{OWN} cannot be rebuilt: {error}");
                None
            }
        }
    }

    /// The server first, so a successor starts the newest one.
    pub(super) fn run(&mut self) -> Rebuilt {
        let is_server_new = self.server();
        if let Some(program) = self.own() {
            return Rebuilt::Own(program);
        }
        if is_server_new {
            Rebuilt::Server
        } else {
            Rebuilt::Nothing
        }
    }
}
