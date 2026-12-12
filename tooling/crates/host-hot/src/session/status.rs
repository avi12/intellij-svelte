//! The status file of the run (`problem_feed::Status`): written at start, around each batch and as a
//! heartbeat, so a stale one says the run is gone, and said on the console.

use std::time::{Duration, Instant};

use problem_feed::{read_applied, Activity, Applied, Status};

use crate::jvm::attach::ide::is_agent_alive;
use crate::jvm::attach::install::swap_folder;
use crate::session::Session;

/// How often the status is written while nothing happens.
const HEARTBEAT: Duration = Duration::from_secs(10);
/// The protocol version the host declares.
const HOST_PROTOCOL_FILE: &str = "src/main/kotlin/com/avi12/intellijsvelte/wire/MessageType.kt";
const PROTOCOL_DECLARATION: &str = "const val PROTOCOL_VERSION = ";
/// The agent's last answer, in the exchange folder.
const ANSWER_FILE: &str = hotswap_agent::exchange::ANSWER_FILE;

/// The version the text of the host's wire file declares.
fn declared_protocol(text: &str) -> Option<String> {
    let rest = text.split_once(PROTOCOL_DECLARATION)?.1;
    let digits: String = rest.chars().take_while(char::is_ascii_digit).collect();
    (!digits.is_empty()).then_some(digits)
}

impl Session<'_> {
    /// Writes the status; with `is_said`, the console gets its line too.
    pub(super) fn publish_status(&mut self, activity: Activity, is_said: bool) {
        self.status_written = Instant::now();
        let exchange = self
            .report
            .plugins_folder
            .as_deref()
            .map_or_else(|| self.report.exchange.clone(), swap_folder);
        let mut status = Status::new(&self.report.sources.root, activity);
        let wire = self.report.host_directory.join(HOST_PROTOCOL_FILE);
        status.host_protocol = std::fs::read_to_string(wire)
            .ok()
            .and_then(|text| declared_protocol(&text));
        status.is_agent_alive = is_agent_alive(&exchange);
        status.last_swap = std::fs::read_to_string(exchange.join(ANSWER_FILE))
            .ok()
            .map(|said| said.trim().to_owned());
        status.last_applied = read_applied(&self.report.sources.root);
        self.say_applied(status.last_applied.as_ref());
        status.pending = self
            .said_pending
            .as_ref()
            .map(crate::host::failure::Failure::summary);
        status.write(&self.report.sources.root);
        if is_said {
            println!("{}", status.line());
        }
    }

    /// Prints the line of the last applied edit once, whichever process applied it; what an
    /// earlier run left is not news.
    fn say_applied(&mut self, applied: Option<&Applied>) {
        let time = applied.map(|found| found.time.clone());
        let is_news = self.is_applied_seen && time != self.said_applied;
        self.is_applied_seen = true;
        self.said_applied = time;
        if let Some(applied) = applied.filter(|_| is_news) {
            println!("{}", applied.line());
        }
    }

    /// Keeps the status fresh while nothing happens.
    pub(super) fn heartbeat(&mut self) {
        let is_due = self.status_written.elapsed() >= HEARTBEAT;
        if is_due {
            self.publish_status(Activity::Watching, false);
        }
    }
}

#[cfg(test)]
mod tests {
    use crate::session::status::declared_protocol;

    #[test]
    fn the_declared_protocol_is_read_from_the_wire_file() {
        let text = "object MessageType {
  const val PROTOCOL_VERSION = 44
}";
        assert_eq!(declared_protocol(text).as_deref(), Some("44"));
        assert_eq!(declared_protocol("nothing"), None);
    }
}
