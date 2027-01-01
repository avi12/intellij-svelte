//! The event loop: reads the host's messages, and turns file changes into updates.

use std::io::{BufRead, BufReader, Read, Write};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::thread;
use std::time::{Duration, Instant};

use problem_feed::Source;

use crate::config::{Config, Finish};
use crate::error::{Error, Result};
use crate::files::store::ModuleStore;
use crate::files::watch::{watch, Batch, Delivery, Watched, Watching};
use crate::hold::Hold;
use crate::protocol::{FromHost, RequestId, ToHost};
use crate::session::{Outbox, Problems, Session};

/// How long an update during which nothing happens holds back the next one.
const APPLY_TIMEOUT: Duration = Duration::from_secs(10);

enum Event {
    /// A line from the host, or `None` once it has closed the pipe.
    Host(Option<String>),
    Changed(Delivery),
}

/// The host at the end of a pipe.
struct Pipe<W>(W);

impl<W: Write> Outbox for Pipe<W> {
    fn deliver(&mut self, message: &ToHost<'_>) -> Result<()> {
        let mut line = serde_json::to_vec(message)?;
        line.push(b'\n');
        self.0
            .write_all(&line)
            .and_then(|()| self.0.flush())
            .map_err(Error::Host)
    }
}

pub(crate) fn serve(
    config: Config,
    finish: Option<Finish>,
    source: Option<Source>,
    input: impl Read + Send + 'static,
    output: impl Write,
) -> Result<()> {
    let (sender, events) = mpsc::channel();
    let changes = sender.clone();
    // Watching starts first, so no edit made during startup is missed
    let watched = Watched {
        root: &config.root,
        framework: config.framework.as_deref(),
        others: &config.watched,
        ignored: &config.ignored,
        generated: config.entry.as_path().parent(),
    };
    let mut watching = watch(&watched, move |delivery| {
        changes.send(Event::Changed(delivery)).is_ok()
    })?;
    let store = ModuleStore::new(&config).finishing(finish);
    thread::spawn(move || {
        for line in BufReader::new(input).lines() {
            let Ok(line) = line else { break };
            if sender.send(Event::Host(Some(line))).is_err() {
                return;
            }
        }
        // The loop has already ended when nothing receives this
        let _ = sender.send(Event::Host(None));
    });
    let mut session =
        Session::new(config.entry, store, Pipe(output)).reporting(config.root.clone());
    if let Some(source) = source {
        session = session.telling(Problems::start(&config.root, source));
    }
    // A host that is taken over says what it runs instead
    if !config.is_adopting {
        session.start()?;
    }
    run_loop(
        &events,
        &mut watching,
        &mut session,
        &Hold::new(config.hold),
    )
}

/// Changes wait while a command is being applied: its modules have not yet said what they accept.
/// Returns once the host closes the pipe.
fn run_loop<O: Outbox>(
    events: &Receiver<Event>,
    watching: &mut Watching,
    session: &mut Session<O>,
    hold: &Hold,
) -> Result<()> {
    let mut waiting: Option<Batch> = None;
    // Syncs whose changes are taken in, answered once their commands are sent
    let mut marked: Vec<RequestId> = Vec::new();
    let mut last_progress = Instant::now();
    loop {
        // Whatever the last turn built may name files no watched folder holds
        let uncovered = session.take_uncovered();
        if !uncovered.is_empty() {
            watching.drop_vanished();
        }
        for file in uncovered {
            watching.cover(file.as_path());
        }
        let now = Instant::now();
        // A compile under way has its own, longer limit, which holds back the apply's
        let compile_deadline = session.compile_deadline();
        let is_stuck = compile_deadline.is_none() && now >= last_progress + APPLY_TIMEOUT;
        let is_giving_up = is_stuck && session.is_busy();
        if is_giving_up {
            session.give_up_waiting();
        }
        let is_held = hold.is_held();
        let can_apply = !session.is_busy() && !is_held;
        if can_apply {
            if let Some(batch) = waiting.take() {
                session.change(&batch)?;
                last_progress = now;
                continue;
            }
        }
        // A held change is not sent, and a sync does not wait for it: the host answers its callers
        let is_all_sent = (waiting.is_none() || is_held) && !session.is_preparing();
        if is_all_sent {
            for request in marked.drain(..) {
                session.synced(request)?;
            }
        }
        let apply_deadline = session.is_busy().then(|| last_progress + APPLY_TIMEOUT);
        let held_check = (is_held && waiting.is_some()).then(|| now + Hold::POLL);
        let wake = [compile_deadline, apply_deadline, held_check]
            .into_iter()
            .flatten()
            .min();
        let event = match wake {
            Some(deadline) => events.recv_timeout(deadline.saturating_duration_since(now)),
            None => events.recv().map_err(|_| RecvTimeoutError::Disconnected),
        };
        match event {
            // Only once nothing waits to be read: an answer that arrived while this was busy counts
            Err(RecvTimeoutError::Timeout) => session.expire_compiles(Instant::now())?,
            Err(RecvTimeoutError::Disconnected) | Ok(Event::Host(None)) => return Ok(()),
            Ok(Event::Changed(Delivery { batch, marks })) => {
                if let Some(batch) = batch {
                    waiting.get_or_insert_with(Batch::default).merge(batch);
                }
                marked.extend(marks);
            }
            Ok(Event::Host(Some(line))) => {
                last_progress = Instant::now();
                match serde_json::from_str::<FromHost>(&line) {
                    Ok(FromHost::Sync { request_id }) => watching.mark(request_id),
                    Ok(message) => session.receive(message)?,
                    Err(error) => eprintln!("hot-core: unreadable host message: {error}"),
                }
            }
        }
    }
}
