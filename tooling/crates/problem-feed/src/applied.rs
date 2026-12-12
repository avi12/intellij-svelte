//! The last edit `dev` applied, as one small record next to the status: the proof, for a person or
//! a coding agent, that a live edit arrived. Only problems go to the feed; this is the good news.

use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::status::replace;
use crate::time::now;

/// The record, under the plugin's own folder that no watcher reads.
const APPLIED_FILE: [&str; 2] = ["dev", "last-applied.json"];
/// The last few records, oldest first: a burst of edits applies in several batches.
const RECENT_FILE: [&str; 2] = ["dev", "recent-applied.json"];
/// The file names of the records, which a watcher of their folder wakes on.
pub const RECORD_FILES: [&str; 2] = [APPLIED_FILE[1], RECENT_FILE[1]];
/// How many records the recent file keeps.
const RECENT_LIMIT: usize = 8;

/// How an edit reached the running app or IDE.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Kind {
    /// Modules swapped in place; the app kept its state.
    Update,
    /// The entry ran again.
    Restart,
    /// Host classes swapped into the running IDE.
    Swap,
    /// The host registered the plugin's descriptor changes.
    Descriptor,
}

/// What was applied last, and when.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Applied {
    /// When it was applied, as `YYYY-MM-DDTHH:MM:SS.mmmZ`.
    pub time: String,
    /// How it was applied.
    pub kind: Kind,
    /// The one line said on the console, without its `applied ` lead.
    pub summary: String,
}

impl Applied {
    /// A record stamped now.
    pub fn new(kind: Kind, summary: String) -> Self {
        Self {
            time: now(),
            kind,
            summary,
        }
    }

    /// The console line: `applied src/a.ts: update (3 modules, 12 ms)`.
    pub fn line(&self) -> String {
        format!("applied {}", self.summary)
    }

    /// Writes the record into the plugin in `root`; a failure is said on stderr and never stops `dev`.
    pub fn record(&self, root: &Path) {
        let Ok(json) = serde_json::to_string_pretty(self) else {
            return;
        };
        let file = applied_file(root);
        if let Err(error) = replace(&file, &json) {
            eprintln!(
                "The record {} could not be written: {error}",
                file.display()
            );
        }
        self.keep_recent(root);
    }

    /// Appends the record to the recent ones, which keep the last [`RECENT_LIMIT`].
    fn keep_recent(&self, root: &Path) {
        let mut recent = read_recent(root);
        recent.push(self.clone());
        let excess = recent.len().saturating_sub(RECENT_LIMIT);
        recent.drain(..excess);
        let Ok(json) = serde_json::to_string_pretty(&recent) else {
            return;
        };
        let file = recent_file(root);
        if let Err(error) = replace(&file, &json) {
            eprintln!(
                "The record {} could not be written: {error}",
                file.display()
            );
        }
    }
}

/// The last few edits the plugin in `root` applied, oldest first.
pub fn read_recent(root: &Path) -> Vec<Applied> {
    let Ok(text) = fs::read_to_string(recent_file(root)) else {
        return Vec::new();
    };
    serde_json::from_str(&text).unwrap_or_default()
}

/// The folder of the records.
pub fn records_folder(root: &Path) -> PathBuf {
    own_file(root, &[APPLIED_FILE[0]])
}

fn recent_file(root: &Path) -> PathBuf {
    own_file(root, &RECENT_FILE)
}

fn own_file(root: &Path, parts: &[&str]) -> PathBuf {
    parts
        .iter()
        .fold(root.join(tool_folders::OWN_FOLDER), |path, part| {
            path.join(part)
        })
}

/// What the plugin in `root` applied last, if anything.
pub fn read_applied(root: &Path) -> Option<Applied> {
    let text = fs::read_to_string(applied_file(root)).ok()?;
    serde_json::from_str(&text).ok()
}

/// Says what an update changed: the file for one, a count for more (relative to `root`, with `/`),
/// then the modules swapped and the milliseconds it took.
///
/// ```
/// let files = ["C:/p/src/a.ts".to_owned()];
/// let said = problem_feed::summarize_update(std::path::Path::new("C:/p"), &files, 0, 3, 12);
/// assert_eq!(said, "src/a.ts: update (3 modules, 12 ms)");
/// ```
pub fn summarize_update(
    root: &Path,
    files: &[String],
    dependents: usize,
    modules: usize,
    millis: u128,
) -> String {
    let is_single = modules == 1;
    let plural = if is_single { "module" } else { "modules" };
    let has_dependents = dependents > 0;
    let more = if has_dependents {
        format!(", +{dependents} dependents")
    } else {
        String::new()
    };
    format!(
        "{}: update ({modules} {plural}{more}, {millis} ms)",
        named(root, files)
    )
}

/// Says what a restart changed, as [`summarize_update`] does for an update.
pub fn summarize_restart(root: &Path, files: &[String], millis: u128) -> String {
    format!(
        "{}: restart (entry re-run, {millis} ms)",
        named(root, files)
    )
}

fn named(root: &Path, files: &[String]) -> String {
    match files {
        [] => "plugin".to_owned(),
        [only] => relative(root, only),
        many => format!("{} files", many.len()),
    }
}

fn relative(root: &Path, file: &str) -> String {
    let file = file.replace('\\', "/");
    let root = root.display().to_string().replace('\\', "/");
    let root = root.strip_prefix("//?/").unwrap_or(&root);
    let file = file.strip_prefix("//?/").unwrap_or(&file);
    file.strip_prefix(root)
        .map_or(file, |rest| rest.trim_start_matches('/'))
        .to_owned()
}

fn applied_file(root: &Path) -> PathBuf {
    own_file(root, &APPLIED_FILE)
}

#[cfg(test)]
mod tests {
    use super::*;

    const BATCH: usize = 37;

    #[test]
    fn one_file_is_named_and_a_batch_is_counted() {
        let root = Path::new("C:/p");
        let one = [r"C:\p\src\a.ts".to_owned()];
        assert_eq!(
            summarize_update(root, &one, 0, 3, 12),
            "src/a.ts: update (3 modules, 12 ms)"
        );
        let many: Vec<String> = (0..BATCH)
            .map(|index| format!("C:/p/src/{index}.ts"))
            .collect();
        assert_eq!(
            summarize_restart(root, &many, 80),
            "37 files: restart (entry re-run, 80 ms)"
        );
        assert_eq!(
            summarize_update(root, &one, 2, 3, 1),
            "src/a.ts: update (3 modules, +2 dependents, 1 ms)"
        );
    }

    #[test]
    fn a_record_is_read_back() {
        let root = tempfile::tempdir().unwrap();
        let applied = Applied::new(Kind::Swap, "host: swapped (2 modules, 5 ms)".to_owned());
        applied.record(root.path());
        assert_eq!(read_applied(root.path()), Some(applied.clone()));
        assert!(applied.line().starts_with("applied host:"));
    }

    #[test]
    fn the_last_few_records_are_kept_oldest_first() {
        let root = tempfile::tempdir().unwrap();
        for i_record in 0..RECENT_LIMIT * 2 {
            Applied::new(Kind::Update, format!("{i_record}")).record(root.path());
        }
        let recent = read_recent(root.path());
        assert_eq!(recent.len(), RECENT_LIMIT);
        assert_eq!(
            recent.first().map(|found| found.summary.as_str()),
            Some("3")
        );
        assert_eq!(
            recent.last().map(|found| found.summary.as_str()),
            Some("10")
        );
    }
}
