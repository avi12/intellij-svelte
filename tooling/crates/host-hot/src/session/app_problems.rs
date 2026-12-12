//! Relays into the problem feed what the host in the IDE says of the app
//! (`host/.../dev/exchange/DevProblems.kt`): its Node process ended or failed, or it speaks another
//! protocol version; and, once it greets the host again, that this went away.

use std::path::Path;

use problem_feed::{Cause, Feed, Report, Source, State};
use serde::Deserialize;

use crate::session::console::Tail;

/// In the exchange folder, beside the app's console.
pub(super) const FILE: &str = "problems.jsonl";

/// One line the host writes.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppNews {
    state: State,
    #[serde(default)]
    source: Option<Source>,
    #[serde(default)]
    title: String,
    #[serde(default)]
    detail: String,
}

pub(super) struct AppProblems {
    lines: Tail,
}

impl AppProblems {
    pub(super) fn new(exchange: &Path) -> Self {
        Self {
            lines: Tail::new(exchange, FILE),
        }
    }

    /// Writes what the host said since the last call.
    pub(super) fn relay(&mut self, feed: &Feed) {
        let Some(text) = self.lines.read() else {
            return;
        };
        for line in text.lines().filter(|line| !line.trim().is_empty()) {
            match serde_json::from_str::<AppNews>(line) {
                Ok(news) => tell(&news, feed),
                Err(error) => eprintln!("host-hot: unreadable app problem {line}: {error}"),
            }
        }
    }
}

/// A protocol mismatch waits for the IDE to run the new host; an app that failed comes back at the
/// next edit.
const fn cause_of(source: Source) -> Cause {
    match source {
        Source::Protocol => Cause::Held,
        _ => Cause::Transient,
    }
}

fn tell(news: &AppNews, feed: &Feed) {
    let is_recovered = news.state == State::Recovered;
    if is_recovered {
        feed.recover_sources(&[Source::App, Source::Protocol]);
        return;
    }
    let source = news.source.unwrap_or(Source::App);
    feed.raise(&Report {
        source,
        cause: cause_of(source),
        title: &news.title,
        detail: &news.detail,
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_hosts_lines_are_read() {
        let raised: AppNews = serde_json::from_str(
            r#"{"state":"raised","source":"protocol","title":"t","detail":"d"}"#,
        )
        .unwrap();
        assert_eq!(raised.source, Some(Source::Protocol));
        assert_eq!(cause_of(Source::Protocol), Cause::Held);
        let recovered: AppNews = serde_json::from_str(r#"{"state":"recovered"}"#).unwrap();
        assert_eq!(recovered.state, State::Recovered);
        assert_eq!(cause_of(Source::App), Cause::Transient);
    }
}
