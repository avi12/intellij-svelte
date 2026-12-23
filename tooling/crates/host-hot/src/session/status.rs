//! The status file of the run (`problem_feed::Status`): written at start, around each batch and as a
//! heartbeat, so a stale one says the run is gone, and said on the console.

use std::time::{Duration, Instant};

use problem_feed::{read_applied, read_apps, read_recent, Activity, Applied, Status};

use crate::jvm::attach::exchange::Exchange;
use crate::jvm::attach::ide::is_agent_alive;
use crate::session::Session;

/// How often the status is written while nothing changes: well within the 40 seconds after which
/// `intellij-svelte status` takes a run to be gone.
const HEARTBEAT: Duration = Duration::from_secs(20);
/// The protocol version the host declares.
const HOST_PROTOCOL_FILE: &str = "src/main/kotlin/com/avi12/intellijsvelte/wire/MessageType.kt";
const PROTOCOL_DECLARATION: &str = "val PROTOCOL_VERSION: Int get() = ";
/// The agent's last answer, in the exchange folder.
const ANSWER_FILE: &str = hotswap_agent::exchange::ANSWER_FILE;

/// The version the text of the host's wire file declares.
fn declared_protocol(text: &str) -> Option<String> {
    let rest = text.split_once(PROTOCOL_DECLARATION)?.1;
    let digits: String = rest.chars().take_while(char::is_ascii_digit).collect();
    (!digits.is_empty()).then_some(digits)
}

/// The version the host project in `host_directory` declares, as its files are now.
pub(super) fn host_protocol(host_directory: &std::path::Path) -> Option<String> {
    std::fs::read_to_string(host_directory.join(HOST_PROTOCOL_FILE))
        .ok()
        .and_then(|text| declared_protocol(&text))
}

impl Session<'_> {
    /// Writes the status when what it says changed or the heartbeat is due; with `is_said`, the
    /// console gets its line too. The time of the file is no change: a run that is idle writes only
    /// its heartbeat.
    pub(super) fn publish_status(&mut self, activity: Activity, is_said: bool) {
        let exchange = Exchange::for_run(&self.report);
        let mut status = Status::new(&self.report.sources.root, activity);
        status.host_protocol = host_protocol(&self.report.host_directory);
        status.running_protocol.clone_from(&self.running_protocol);
        // What the host answered an app with after the last swap is what it runs, whatever was swapped
        if let Some(seen) = self.host_seen() {
            status.running_protocol = Some(seen);
        }
        status.is_agent_alive = is_agent_alive(&exchange.agent);
        status.apps = read_apps(&exchange.host);
        status.last_swap = std::fs::read_to_string(exchange.agent.join(ANSWER_FILE))
            .ok()
            .map(|said| said.trim().to_owned());
        status.last_applied = read_applied(&self.report.sources.root);
        status.recent = read_recent(&self.report.sources.root);
        self.say_applied(&status.recent);
        status.pending = self
            .said_pending
            .as_ref()
            .map(crate::host::failure::Failure::summary);
        let is_changed = self
            .status_written
            .as_ref()
            .is_none_or(|written| !says_the_same(written, &status));
        let is_due = self.status_written_at.elapsed() >= HEARTBEAT;
        let is_write_needed = is_changed || is_due;
        if is_write_needed {
            status.write(&self.report.sources.root);
            self.status_written_at = Instant::now();
            self.status_written = Some(status.clone());
        }
        if is_said {
            println!("{}", status.line());
        }
    }

    /// Prints the line of each applied edit once, whichever process applied it; what an earlier
    /// run left is not news.
    fn say_applied(&mut self, recent: &[Applied]) {
        let newest = recent.last().map(|found| found.time.clone());
        let was_seen = std::mem::replace(&mut self.is_applied_seen, true);
        let said = self.said_applied.clone();
        self.said_applied = newest.or(said.clone());
        if !was_seen {
            return;
        }
        for applied in recent
            .iter()
            .filter(|found| said.as_ref().is_none_or(|time| found.time > *time))
        {
            println!("{}", applied.line());
        }
    }

    /// Looks again at what the status says, which a change of the files it reads is cause for.
    pub(super) fn heartbeat(&mut self) {
        self.publish_status(Activity::Watching, false);
    }

    /// When the next heartbeat is due.
    pub(super) fn heartbeat_due(&self) -> Instant {
        self.status_written_at + HEARTBEAT
    }
}

/// Whether two statuses say the same, but for when they were written.
fn says_the_same(written: &Status, status: &Status) -> bool {
    let mut stamped = status.clone();
    stamped.time.clone_from(&written.time);
    *written == stamped
}

#[cfg(test)]
mod tests {
    use crate::session::status::{declared_protocol, says_the_same};
    use problem_feed::{Activity, Status};

    #[test]
    fn the_declared_protocol_is_read_from_the_wire_file() {
        let text = "object MessageType {
  val PROTOCOL_VERSION: Int get() = 44
}";
        assert_eq!(declared_protocol(text).as_deref(), Some("44"));
        assert_eq!(declared_protocol("nothing"), None);
    }

    #[test]
    fn the_time_of_a_status_is_no_change_but_anything_else_is() {
        let root = std::path::Path::new("p");
        let written = Status::new(root, Activity::Watching);
        let mut later = written.clone();
        later.time = "another time".to_owned();
        assert!(says_the_same(&written, &later));
        later.is_agent_alive = true;
        assert!(!says_the_same(&written, &later));
    }
}
