//! Asks the host of a development run to apply what changed on disk
//! (`host/.../dev/DevContributions.kt`): nothing is rebuilt and the plugin is not reloaded.

use std::path::Path;
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

use crate::contract::{APP, RESOURCES};
use crate::error::{Error, Result};
use crate::host::failure::Failure;

const REQUEST_FILE: &str = "apply.json";
const PENDING_FILE: &str = "apply.json.tmp";
const ANSWER_FILE: &str = "applied.json";
const RECEIPT_FILE: &str = "received.json";
const RENAME_TRIES: u32 = 40;
const RENAME_WAIT: Duration = Duration::from_millis(50);

#[derive(Debug, Clone, Copy)]
pub(crate) struct Timing {
    /// How long a host takes to say it read a request; with no receipt by then, none runs.
    pub(crate) receipt: Duration,
    /// How long a received request may wait for the IDE: a modal dialog holds it until it closes.
    pub(crate) apply: Duration,
    /// When a received request still waits, why is said once.
    pub(crate) notice: Duration,
    pub(crate) poll: Duration,
}

pub(crate) const TIMING: Timing = Timing {
    receipt: Duration::from_secs(15),
    apply: Duration::from_secs(600),
    notice: Duration::from_secs(3),
    poll: Duration::from_millis(100),
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Request<'a> {
    stamp: u128,
    resources: Vec<&'a str>,
    app_files: Vec<&'a str>,
    /// The classes did not arrive, so the host keeps the contributions it has.
    is_code_old: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    notice: Option<Notice<'a>>,
}

/// An IDE notification the host shows instead of applying anything.
#[derive(Debug, Clone, Copy, Serialize)]
pub(crate) struct Notice<'a> {
    pub(crate) title: &'a str,
    pub(crate) text: &'a str,
}

#[derive(Deserialize)]
struct Receipt {
    stamp: u128,
}

#[derive(Debug, Deserialize)]
pub(crate) struct Applied {
    stamp: u128,
    pub(crate) registered: u32,
    pub(crate) disposed: u32,
    /// What applied, but not as fully as at start.
    pub(crate) notes: Vec<String>,
    /// What could not apply, each naming the element and the fix.
    pub(crate) errors: Vec<String>,
    /// Why nothing applied: the IDE keeps what it had.
    #[serde(default)]
    pub(crate) failure: Option<Failure>,
}

/// Replaces a file the host may have open, which Windows refuses for a moment.
pub(crate) fn rename_when_free(from: &Path, to: &Path) -> Result<()> {
    let mut attempt = 1;
    loop {
        let Err(source) = std::fs::rename(from, to) else {
            return Ok(());
        };
        let is_busy = matches!(
            source.kind(),
            std::io::ErrorKind::PermissionDenied | std::io::ErrorKind::ResourceBusy
        );
        let is_given_up = !is_busy || attempt >= RENAME_TRIES;
        if is_given_up {
            return Err(Error::file(to, source));
        }
        attempt += 1;
        thread::sleep(RENAME_WAIT);
    }
}

fn read_json<T: for<'de> Deserialize<'de>>(file: &Path) -> Option<T> {
    serde_json::from_slice(&std::fs::read(file).ok()?).ok()
}

fn below<'a>(files: &'a [String], folder: &str) -> Vec<&'a str> {
    files
        .iter()
        .filter_map(|file| file.strip_prefix(folder)?.strip_prefix('/'))
        .collect()
}

/// What a request asks for.
struct Body<'a> {
    changed: &'a [String],
    is_code_old: bool,
    notice: Option<Notice<'a>>,
}

/// Writes the request, renamed into place so the host never reads half of one.
fn request(exchange: &Path, stamp: u128, body: &Body<'_>) -> Result<()> {
    let file = exchange.join(REQUEST_FILE);
    let body = serde_json::to_vec(&Request {
        stamp,
        resources: below(body.changed, RESOURCES),
        app_files: below(body.changed, APP),
        is_code_old: body.is_code_old,
        notice: body.notice,
    })
    .map_err(|source| Error::Json {
        path: file.clone(),
        source,
    })?;
    std::fs::create_dir_all(exchange).map_err(|source| Error::file(exchange, source))?;
    let pending = exchange.join(PENDING_FILE);
    std::fs::write(&pending, body).map_err(|source| Error::file(&pending, source))?;
    rename_when_free(&pending, &file)
}

/// What the host did with the changed files of the host project, or nothing when it did not answer.
pub(crate) fn apply_live(
    exchange: &Path,
    changed: &[String],
    is_code_old: bool,
    on_waiting: &mut dyn FnMut(),
    timing: Timing,
) -> Result<Option<Applied>> {
    let body = Body {
        changed,
        is_code_old,
        notice: None,
    };
    send(exchange, &body, on_waiting, timing)
}

/// Has the running host show a notification; where none answers, the request stays for it.
pub(crate) fn notify(exchange: &Path, notice: Notice<'_>, timing: Timing) -> Result<()> {
    let body = Body {
        changed: &[],
        is_code_old: false,
        notice: Some(notice),
    };
    send(exchange, &body, &mut || {}, timing).map(drop)
}

fn send(
    exchange: &Path,
    body: &Body<'_>,
    on_waiting: &mut dyn FnMut(),
    timing: Timing,
) -> Result<Option<Applied>> {
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |since| since.as_millis());
    let answer = exchange.join(ANSWER_FILE);
    let receipt = exchange.join(RECEIPT_FILE);
    // Either may well not be there
    let _ = std::fs::remove_file(&answer);
    let _ = std::fs::remove_file(&receipt);
    request(exchange, stamp, body)?;
    let started = Instant::now();
    let mut timeout = timing.receipt;
    let mut is_noticed = false;
    loop {
        let is_waiting = started.elapsed() < timeout;
        if !is_waiting {
            break;
        }
        thread::sleep(timing.poll);
        let found = read_json::<Applied>(&answer).filter(|applied| applied.stamp == stamp);
        if found.is_some() {
            return Ok(found);
        }
        let is_received =
            read_json::<Receipt>(&receipt).is_some_and(|received| received.stamp == stamp);
        if is_received {
            timeout = timing.apply;
        }
        let is_held = is_received && !is_noticed && started.elapsed() >= timing.notice;
        if is_held {
            is_noticed = true;
            on_waiting();
        }
    }
    Ok(None)
}

/// The console line that sums up what the host applied.
pub(crate) fn summary(applied: &Applied, elapsed: Duration) -> String {
    let counts: Vec<String> = [
        (applied.registered, "registered"),
        (applied.disposed, "removed"),
    ]
    .into_iter()
    .filter(|&(count, _)| count > 0)
    .map(|(count, what)| format!("{count} {what}"))
    .collect();
    let listed = if counts.is_empty() {
        String::new()
    } else {
        format!(": {}", counts.join(", "))
    };
    format!("Applied live in {:.1} s{listed}", elapsed.as_secs_f64())
}

#[cfg(test)]
mod tests;
