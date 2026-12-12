//! The writer: one per plugin a process serves, which appends to the plugin's feed and to the
//! machine's. A failure to write is said on stderr and never stops `dev`.

use std::io;
use std::path::{Path, PathBuf};

use crate::location::{error_code, locate};
use crate::schema::{Cause, Problem, Source, State};
use crate::state::unresolved;
use crate::store::{append, locked, read};
use crate::time::now;

/// The plugin's feed, under its own folder that no watcher reads.
const PLUGIN_FEED: [&str; 2] = ["dev", "problems.jsonl"];
/// The machine's feed, in `~/.intellij-svelte`.
const MACHINE_FEED: &str = "dev-problems.jsonl";
/// The size at which a plugin's feed is rotated.
const PLUGIN_CAP: u64 = 1024 * 1024;
/// The size at which the machine's feed is rotated.
const MACHINE_CAP: u64 = 4 * 1024 * 1024;

/// The feed of the plugin in `root`.
pub(crate) fn plugin_feed(root: &Path) -> PathBuf {
    PLUGIN_FEED
        .iter()
        .fold(root.join(tool_folders::OWN_FOLDER), |path, part| {
            path.join(part)
        })
}

/// The machine's feed, which every plugin's lines also go to; none without a home folder.
pub(crate) fn machine_feed() -> Option<PathBuf> {
    tool_folders::machine_folder().map(|folder| folder.join(MACHINE_FEED))
}

/// The plugin's folder as a line names it: a canonical Windows path loses its `\\?\` prefix.
fn plugin_name(root: &Path) -> String {
    let name = root.display().to_string();
    name.strip_prefix(r"\\?\")
        .map(str::to_owned)
        .unwrap_or(name)
}

/// What a writer says of a problem; the feed adds when, where and how bad.
#[derive(Debug, Clone, Copy)]
pub struct Report<'a> {
    /// What raised it.
    pub source: Source,
    /// Who it is the news of.
    pub cause: Cause,
    /// One line, as the balloon's title.
    pub title: &'a str,
    /// What went wrong; the first file it names becomes the problem's place.
    pub detail: &'a str,
}

/// The feeds of one plugin.
#[derive(Debug, Clone)]
pub struct Feed {
    plugin: String,
    plugin_file: PathBuf,
    machine_file: Option<PathBuf>,
    plugin_cap: u64,
    machine_cap: u64,
}

impl Feed {
    /// The feeds of the plugin in `root`.
    ///
    /// ```no_run
    /// use problem_feed::{Cause, Feed, Report, Source};
    /// let feed = Feed::new(std::path::Path::new("."));
    /// feed.raise(&Report { source: Source::App, cause: Cause::Transient, title: "x", detail: "y" });
    /// ```
    pub fn new(root: &Path) -> Self {
        Self {
            plugin: plugin_name(root),
            plugin_file: plugin_feed(root),
            machine_file: machine_feed(),
            plugin_cap: PLUGIN_CAP,
            machine_cap: MACHINE_CAP,
        }
    }

    /// Feeds in `folder`, rotated at `cap` bytes, for tests.
    #[cfg(test)]
    fn in_folder(folder: &Path, plugin: &str, cap: u64) -> Self {
        Self {
            plugin: plugin.to_owned(),
            plugin_file: plugin_feed(&folder.join(plugin)),
            machine_file: Some(folder.join(MACHINE_FEED)),
            plugin_cap: cap,
            machine_cap: cap,
        }
    }

    /// Raises a problem, unless the same one already stands.
    pub fn raise(&self, report: &Report<'_>) {
        let location = locate(report.detail);
        let problem = Problem {
            time: now(),
            plugin: self.plugin.clone(),
            source: report.source,
            severity: report.cause.severity(),
            cause: report.cause,
            title: report.title.trim().to_owned(),
            detail: report.detail.trim().to_owned(),
            file: location.as_ref().map(|place| place.file.clone()),
            line: location.as_ref().and_then(|place| place.line),
            column: location.as_ref().and_then(|place| place.column),
            code: error_code(report.detail),
            state: State::Raised,
        };
        self.write(|standing| {
            let is_standing = standing.iter().any(|earlier| {
                earlier.is_same_key(&problem)
                    && earlier.title == problem.title
                    && earlier.detail == problem.detail
            });
            if is_standing {
                Vec::new()
            } else {
                vec![problem]
            }
        });
    }

    /// Says the problem of `source` and `cause` went away, if one stands.
    pub fn recover(&self, source: Source, cause: Cause) {
        self.write(|standing| {
            recovered(standing, |problem| {
                problem.source == source && problem.cause == cause
            })
        });
    }

    /// Says every problem of `sources` went away: a run that starts knows nothing an earlier one
    /// left standing.
    pub fn recover_sources(&self, sources: &[Source]) {
        self.write(|standing| recovered(standing, |problem| sources.contains(&problem.source)));
    }

    fn write(&self, lines: impl FnOnce(Vec<Problem>) -> Vec<Problem>) {
        if let Err(error) = self.try_write(lines) {
            eprintln!("problem feed: {}: {error}", self.plugin_file.display());
        }
    }

    /// The plugin's feed decides what to write, under its lock; the machine's takes the same.
    fn try_write(&self, lines: impl FnOnce(Vec<Problem>) -> Vec<Problem>) -> io::Result<()> {
        let written = locked(&self.plugin_file, || {
            let standing = unresolved(&read(&self.plugin_file)?);
            let written = lines(standing);
            append(&self.plugin_file, &written, self.plugin_cap)?;
            Ok(written)
        })?;
        let Some(machine_file) = self.machine_file.as_deref() else {
            return Ok(());
        };
        if written.is_empty() {
            return Ok(());
        }
        locked(machine_file, || {
            append(machine_file, &written, self.machine_cap)
        })
    }
}

/// The `recovered` lines of the standing problems `is_ended` picks.
fn recovered(standing: Vec<Problem>, is_ended: impl Fn(&Problem) -> bool) -> Vec<Problem> {
    let time = now();
    standing
        .into_iter()
        .filter(|problem| is_ended(problem))
        .map(|problem| Problem {
            time: time.clone(),
            state: State::Recovered,
            ..problem
        })
        .collect()
}

#[cfg(test)]
mod tests;
