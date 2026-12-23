//! The status of one `dev` run, as one small file a person or a coding agent reads without a
//! screenshot: whether it is alive, what the host speaks, whether the IDE's agent answers, what was
//! swapped last and what waits. The plugin's copy is `<plugin>/.intellij-svelte/dev/status.json`;
//! the machine's, `~/.intellij-svelte/status/<plugin folder name>.json`, lets one look cover every
//! running `dev`.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};

use crate::applied::Applied;
use crate::apps::App;
use crate::time::now;

/// The plugin's copy, under its own folder that no watcher reads.
const PLUGIN_STATUS: [&str; 2] = ["dev", "status.json"];
/// The machine's folder of copies, in `~/.intellij-svelte`.
const MACHINE_STATUS: &str = "status";

/// What a `dev` run is doing.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Activity {
    /// Nothing to do: it watches for edits.
    Watching,
    /// An edit is being prepared, built or swapped in.
    Building,
}

/// The state of one `dev` run at `time`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    /// The plugin's folder.
    pub plugin: String,
    /// The `host-hot` process that wrote this.
    pub pid: u32,
    /// When it wrote this, as `YYYY-MM-DDTHH:MM:SS.mmmZ`; a stale one means the run is gone.
    pub time: String,
    /// What it is doing.
    pub activity: Activity,
    /// The protocol version the built host speaks.
    pub host_protocol: Option<String>,
    /// The protocol version of the host the IDE runs: the one it started with or the last swap
    /// brought. An app of another version waits for it in `dev`, keeping the old app running.
    #[serde(default)]
    pub running_protocol: Option<String>,
    /// Whether the IDE's hot-swap agent answers.
    pub is_agent_alive: bool,
    /// What the last swap did, as the agent said it.
    pub last_swap: Option<String>,
    /// The plugin's app in each open project, as its host sees it: only this says whether what
    /// the user opens shows anything.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub apps: Vec<App>,
    /// What waits, such as the held classes or a version skew, with the step that is blocked.
    pub pending: Option<String>,
    /// The last edit that was applied live, for proof that an edit arrived.
    #[serde(default)]
    pub last_applied: Option<Applied>,
    /// The last few applied edits, oldest first: a burst of edits applies in several batches.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub recent: Vec<Applied>,
}

impl Status {
    /// A status stamped now.
    pub fn new(plugin: &Path, activity: Activity) -> Self {
        Self {
            plugin: plugin_name(plugin),
            pid: std::process::id(),
            time: now(),
            activity,
            host_protocol: None,
            running_protocol: None,
            is_agent_alive: false,
            last_swap: None,
            apps: Vec::new(),
            pending: None,
            last_applied: None,
            recent: Vec::new(),
        }
    }

    /// The line a console or a person reads: `dev: watching, host 44, agent ok, swap ok ...`.
    ///
    /// ```
    /// let status = problem_feed::Status::new(std::path::Path::new("."), problem_feed::Activity::Watching);
    /// assert!(status.line().starts_with("dev: watching"));
    /// ```
    pub fn line(&self) -> String {
        let activity = match self.activity {
            Activity::Watching => "watching",
            Activity::Building => "building",
        };
        let host = self.host_protocol.as_deref().unwrap_or("?");
        let agent = if self.is_agent_alive { "ok" } else { "absent" };
        let swap = self.last_swap.as_deref().unwrap_or("none yet");
        let apps = self
            .apps
            .iter()
            .fold(String::new(), |said, app| format!("{said}, {app}"));
        let pending = self.pending.as_deref().map_or_default(|text| {
            format!(", waiting: {}", text.lines().next().unwrap_or_default())
        });

        format!("dev: {activity}, host {host}, agent {agent}, last swap {swap}{apps}{pending}")
    }

    /// Writes the plugin's copy and the machine's; a failure is said on stderr and never stops `dev`.
    pub fn write(&self, root: &Path) {
        let json = match serde_json::to_string_pretty(self) {
            Ok(json) => json,
            Err(error) => return eprintln!("The status could not be written: {error}"),
        };
        let machine = machine_status(root);
        for file in std::iter::once(plugin_status(root)).chain(machine) {
            if let Err(error) = replace(&file, &json) {
                eprintln!(
                    "The status {} could not be written: {error}",
                    file.display()
                );
            }
        }
    }
}

/// The status the plugin in `root` last wrote, if any.
pub fn read_status(root: &Path) -> Option<Status> {
    let text = fs::read_to_string(plugin_status(root)).ok()?;
    serde_json::from_str(&text).ok()
}

/// Counts this process's writes, so each has a temporary file of its own.
static WRITES: AtomicU64 = AtomicU64::new(0);

/// Writes whole, so a reader never sees half of it.
pub(crate) fn replace(file: &Path, text: &str) -> io::Result<()> {
    if let Some(folder) = file.parent() {
        fs::create_dir_all(folder)?;
    }
    // Each writer has a name of its own: several processes write one status, and a shared name lets
    // one rename the file another has just written
    let pending = file.with_extension(format!(
        "{}.{}.tmp",
        std::process::id(),
        WRITES.fetch_add(1, Ordering::Relaxed)
    ));
    fs::write(&pending, text)?;
    fs::rename(&pending, file).inspect_err(|_| drop(fs::remove_file(&pending)))
}

fn plugin_name(root: &Path) -> String {
    let name = root.display().to_string();
    name.strip_prefix(r"\?\").map(str::to_owned).unwrap_or(name)
}

fn plugin_status(root: &Path) -> PathBuf {
    PLUGIN_STATUS
        .iter()
        .fold(root.join(tool_folders::OWN_FOLDER), |path, part| {
            path.join(part)
        })
}

/// `status/<the plugin folder's name>.json` of the machine's folder.
fn machine_status(root: &Path) -> Option<PathBuf> {
    let name = root.file_name()?.to_string_lossy().into_owned();
    Some(
        tool_folders::machine_folder()?
            .join(MACHINE_STATUS)
            .join(format!("{name}.json")),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_written_status_is_read_back_and_says_what_waits() {
        let root = tempfile::tempdir().unwrap();
        let mut status = Status::new(root.path(), Activity::Watching);
        status.host_protocol = Some("44".to_owned());
        status.is_agent_alive = true;
        status.last_applied = Some(Applied::new(
            crate::Kind::Update,
            "src/a.ts: update (1 module, 2 ms)".to_owned(),
        ));
        status.pending = Some("the host speaks 40, the app 44\nrestart".to_owned());
        replace(
            &plugin_status(root.path()),
            &serde_json::to_string(&status).unwrap(),
        )
        .unwrap();
        let text = fs::read_to_string(plugin_status(root.path())).unwrap();
        assert!(
            text.contains("\"hostProtocol\"")
                && text.contains("\"isAgentAlive\"")
                && text.contains("\"lastApplied\"")
        );
        let read = read_status(root.path()).unwrap();
        assert_eq!(read, status);
        assert_eq!(
            read.line(),
            "dev: watching, host 44, agent ok, last swap none yet, waiting: the host speaks 40, the app 44"
        );
        status.apps = vec![App {
            project: "edge".to_owned(),
            state: crate::AppState::Failed,
            protocol: None,
            reason: Some("speaks 50".to_owned()),
        }];
        assert!(status
            .line()
            .contains("last swap none yet, app DOWN in edge: speaks 50, waiting"));
    }
}

#[cfg(test)]
mod older_status {
    use super::*;

    #[test]
    fn a_status_without_last_applied_still_reads() {
        let text = r#"{"plugin":"p","pid":1,"time":"t","activity":"watching","hostProtocol":null,"isAgentAlive":false,"lastSwap":null,"pending":null}"#;
        let read: Status = serde_json::from_str(text).unwrap();
        assert_eq!(read.last_applied, None);
    }
}
