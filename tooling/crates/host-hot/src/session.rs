//! One `dev` run: prepare and install, then wait for edits. One build runs at a time; what arrives
//! meanwhile waits in the channel and makes exactly one more run. Between edits the loop sleeps.

use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::time::{Duration, Instant};

use crate::build::process::{self, GradleTask, Priority};
use crate::error::{Error, Result};
use hot_core::FingerprintCache;

use crate::host::changes::{fingerprint, Edits};
use crate::host::failure::Failure;
use crate::host::plan::Plan;
use crate::host::snapshot::{self, Host};
use crate::jvm::attach::exchange::Exchange;
use crate::jvm::attach::hot::rewrite_installed;
use crate::jvm::attach::ide::{ide_started, is_agent_alive, is_ide_running};
use crate::jvm::attach::install::{attach_app, attach_plugin, installed_jar, swap_folder};
use crate::jvm::attach::swap::forget_handed_of;
use crate::options::Options;
use crate::report::Report;
use crate::watch::debounce::Debouncer;
use first_prepare::Saves;
use problem_feed::{Feed, Report as Problem, Source};

mod app_problems;
mod assets;
mod batch;
mod console;
mod deploy;
mod first_prepare;
mod handover;
mod hold;
mod notices;
mod prepare;
mod reload;
mod restart;
mod sandbox;
mod status;
mod watching;

use app_problems::AppProblems;
use batch::{Batch, Notices};
use console::{Tail, APP_LOG};
use handover::{Ended, Run, Sandbox};
use watching::Watching;

const CLOSE_POLL: Duration = Duration::from_secs(5);
/// How often the IDE's start is looked at, which lists the machine's processes.
/// What the app is told of a host whose protocol is not known yet: no app speaks it.
const UNKNOWN_PROTOCOL: &str = "unknown";
const RESTART_POLL: Duration = Duration::from_secs(5);
/// How often a running sandbox's end and the app's output are looked at.
const CHILD_POLL: Duration = Duration::from_millis(500);
/// How long the loop sleeps with nothing due.
const IDLE: Duration = Duration::from_secs(3600);

pub(crate) struct Session<'a> {
    options: &'a Options,
    report: Report,
    priority: Priority,
    /// The host project as the IDE runs it.
    running: Host,
    /// The protocol version that host speaks, which the app waits for after a bump.
    running_protocol: Option<String>,
    /// The last host project an attached IDE took what it could of, while a restart is needed.
    attempted: Option<Host>,
    said_pending: Option<Failure>,
    /// The build error that stands, which the IDE hears of once it lasts.
    build_error: Option<notices::BuildError>,
    /// The kind of the held or internal balloon on screen, which a later swap clears.
    standing: Option<crate::host::failure::Cause>,
    /// Where every problem told goes too, for coding agents.
    problems: Feed,
    edits: Edits,
    /// The parsed plugin sources, so an edit parses only the files it changed.
    fingerprints: FingerprintCache,
    /// When to look next whether the IDE closed, while a build waits for that.
    install_check: Option<Instant>,
    /// When the developer's IDE started, as last looked: a later start is a restart, which loads the installed jar.
    ide_epoch: Option<std::time::SystemTime>,
    epoch_checked: Instant,
    /// The newest host is to be swapped into an IDE that was running before this run.
    is_resync_due: bool,
    /// A resync that waits for the restarted IDE's hot-swap agent to answer.
    awaited_agent: Option<restart::Awaited>,
    /// When the status file was last written, which a heartbeat keeps fresh.
    status_written_at: Instant,
    /// What it said, so that only a change is written.
    status_written: Option<problem_feed::Status>,
    /// When the last applied edit that the console said happened.
    said_applied: Option<String>,
    /// Whether the record of an earlier run was looked at, which is no news.
    is_applied_seen: bool,
}

impl<'a> Session<'a> {
    fn new(options: &'a Options, report: Report, priority: Priority) -> Self {
        let mut fingerprints = FingerprintCache::default();
        let mut session = Self {
            options,
            priority,
            running: snapshot::read(&report.host_directory),
            running_protocol: status::host_protocol(&report.host_directory),
            attempted: None,
            said_pending: None,
            build_error: None,
            standing: None,
            problems: Feed::new(&report.sources.root),
            edits: Edits::new(fingerprint(&mut fingerprints, &report.sources)),
            fingerprints,
            install_check: None,
            ide_epoch: None,
            epoch_checked: Instant::now(),
            is_resync_due: false,
            awaited_agent: None,
            status_written_at: Instant::now(),
            status_written: None,
            said_applied: None,
            is_applied_seen: false,
            report,
        };
        // A file left by a run that ended would hold the app of this one
        session.release_hold();
        session.ide_epoch = session.ide_started();
        // An IDE that already runs knows a host this run never saw: which one is learned by
        // swapping the newest in, and the app waits until then
        session.is_resync_due = session.ide_epoch.is_some();
        // A run that took over from another never saw the install of its own start: the IDE that
        // runs still takes the newest host when it closes
        if session.is_resync_due {
            session.install_once_closed();
        }
        if session.is_resync_due {
            session.running_protocol = Some(UNKNOWN_PROTOCOL.to_owned());
        }
        // What an earlier run left standing is no longer known to be so
        session.problems.recover_sources(&notices::SOURCES);
        session
    }

    /// When the developer's IDE started, for an attached run.
    pub(super) fn ide_started(&self) -> Option<std::time::SystemTime> {
        self.report.plugins_folder.as_ref()?;
        ide_started(self.report.ide_home.as_deref()?)
    }

    /// An IDE that restarted loaded the plugin's installed jar again, which may be older than what
    /// this run last swapped in: the newest build is swapped into it, as an edit would.
    fn check_ide_restart(&mut self) -> Result<()> {
        let is_resync = std::mem::take(&mut self.is_resync_due);
        let is_recent = self.epoch_checked.elapsed() < RESTART_POLL && !is_resync;
        if is_recent {
            return Ok(());
        }
        self.epoch_checked = Instant::now();
        let started = self.ide_started();
        let is_restarted = self
            .ide_epoch
            .zip(started)
            .is_some_and(|(before, now)| now > before)
            && !is_resync;
        self.ide_epoch = started.or(self.ide_epoch);
        let is_swap_due = (is_restarted || is_resync) && self.awaited_agent.is_none();
        if is_swap_due {
            self.awaited_agent = Some(restart::Awaited::new());
            self.running_protocol = Some(UNKNOWN_PROTOCOL.to_owned());
        }
        // A run that is new beside an IDE that is not: what that was given before is not known here
        let is_only_catching_up = is_swap_due && !is_restarted;
        if is_only_catching_up {
            println!("The newest host is swapped into the IDE that runs, as far as it is behind");
        }
        let is_restart_news = is_swap_due && is_restarted;
        if is_restart_news {
            println!("The IDE runs the jar it installed, so the newest host is swapped in");
            self.problems.raise(&Problem {
                source: Source::Protocol,
                cause: problem_feed::Cause::Held,
                title: "The restarted IDE runs an older host than the build",
                detail: &skew_detail(),
            });
        }
        let is_alive = self
            .agent_exchange()
            .is_none_or(|exchange| is_agent_alive(&exchange));
        let Some(awaited) = self.awaited_agent.as_mut() else {
            return Ok(());
        };
        match awaited.step(is_alive) {
            restart::Step::Wait => return Ok(()),
            restart::Step::SayMissing => {}
            restart::Step::Swap => self.awaited_agent = None,
        }
        let after = snapshot::read(&self.report.host_directory);
        self.deploy(&Plan::resync(), after, Instant::now())?;
        self.sync_running_protocol();
        // Taken whole: the host the IDE runs is the build, so the app's protocol matches again
        if self.said_pending.is_none() {
            self.problems
                .recover(Source::Protocol, problem_feed::Cause::Held);
        }
        Ok(())
    }

    /// The exchange folder of the attached IDE's hot-swap agent; none for a sandbox run.
    fn agent_exchange(&self) -> Option<PathBuf> {
        let plugins = self.report.plugins_folder.as_ref()?;
        Some(swap_folder(plugins, &self.report.plugin_name))
    }

    /// Installs the built plugin once the IDE that holds the old one has closed.
    fn install_once_closed(&mut self) {
        if self.report.ide_home.is_some() {
            self.install_check
                .get_or_insert_with(|| Instant::now() + CLOSE_POLL);
        }
    }

    /// Installs the build into the plugins folder of an IDE that is closed.
    fn attach(&self, plugins: &Path) -> Result<PathBuf> {
        let name = &self.report.plugin_name;
        let target = attach_plugin(&self.report.host_directory, name, plugins)?;
        let installed = installed_jar(plugins, name).filter(|_| self.options.is_hot_fields);
        if let Some(installed) = installed {
            rewrite_installed(&installed)?;
        }
        Ok(target)
    }

    /// Forgets what the agent was handed for the plugin just installed.
    fn forget_handed(&self, plugins: &Path, exchange: &Path) {
        let installed = installed_jar(plugins, &self.report.plugin_name);
        if let Some(installed) = installed {
            forget_handed_of(exchange, &installed);
        }
    }

    fn check_install(&mut self) -> Result<()> {
        let is_due = self.install_check.is_some_and(|due| Instant::now() >= due);
        let target = self.report.plugins_folder.as_ref();
        let Some((plugins, ide_home)) = target.zip(self.report.ide_home.as_ref()) else {
            return Ok(());
        };
        if !is_due {
            return Ok(());
        }
        let exchange = swap_folder(plugins, &self.report.plugin_name);
        if is_ide_running(&exchange, ide_home) {
            self.install_check = Some(Instant::now() + CLOSE_POLL);
            return Ok(());
        }
        // A closing IDE may still map the jars for a moment: a failed install is tried again
        self.install_check = Some(Instant::now() + CLOSE_POLL);
        self.attach(plugins)?;
        self.install_check = None;
        self.forget_handed(plugins, &exchange);
        println!("The IDE is closed: the new host is installed for its next start");
        self.release_hold();
        Ok(())
    }

    /// The first build of an attached run, into the developer's own IDE.
    fn install(&mut self) -> Result<()> {
        let gradle = process::gradle(&self.report, GradleTask::PrepareSandbox, self.priority);
        let status = process::pass_through(gradle)?;
        if !status.success() {
            return Err(gradle_exit(GradleTask::PrepareSandbox, status.code()));
        }
        let Some(plugins) = self.report.plugins_folder.clone() else {
            return Ok(());
        };
        // A running IDE reads classes from the installed jar as it needs them, so that jar is
        // left alone until it closes
        let exchange = swap_folder(&plugins, &self.report.plugin_name);
        let is_held = installed_jar(&plugins, &self.report.plugin_name).is_some()
            && self
                .report
                .ide_home
                .as_ref()
                .is_some_and(|ide_home| is_ide_running(&exchange, ide_home));
        if is_held {
            // The app is Node's, not the IDE's: it moves now, so the app starts on what this run built
            attach_app(
                &self.report.host_directory,
                &self.report.plugin_name,
                &plugins,
            )?;
            self.install_once_closed();
            println!("Your IDE is running: this build installs itself once it is closed");
        } else {
            let target = self.attach(&plugins)?;
            self.forget_handed(&plugins, &exchange);
            println!("Installed into {}", target.display());
        }
        println!("Watching for changes (--sandbox runs a sandbox IDE instead)");
        println!(
            "Your IDE is never restarted: if it does not show the plugin yet, it loads it at its next start"
        );
        Ok(())
    }

    fn sleep_for(&self, debouncer: &Debouncer, has_child: bool) -> Duration {
        let now = Instant::now();
        // The app's output and the records of applied edits wake the loop as they are written
        let restart_check = self.ide_epoch.map(|_| self.epoch_checked + RESTART_POLL);
        [
            debouncer.deadline(),
            self.install_check,
            restart_check,
            self.build_error_due(),
            Some(self.heartbeat_due()),
        ]
        .into_iter()
        .flatten()
        .map(|due| due.saturating_duration_since(now))
        // A sandbox that ends is seen
        .chain(has_child.then_some(CHILD_POLL))
        .min()
            .unwrap_or(IDLE)
    }

    /// Waits for edits until the sandbox IDE, if any, exits, or the run is handed over.
    fn serve(
        &mut self,
        watching: &mut Watching,
        events: &Receiver<PathBuf>,
        mut run: Run,
    ) -> Result<ExitCode> {
        self.publish_status(problem_feed::Activity::Watching, true);
        let mut debouncer = Debouncer::default();
        let mut batch = Batch::default();
        let mut notices = Notices::default();
        let exchange = Exchange::for_run(&self.report).host;
        let mut console = Tail::new(&exchange, APP_LOG);
        let mut app_problems = AppProblems::new(&exchange);
        loop {
            if let Some(text) = console.read() {
                app_problems::route_console(&text, &self.problems);
            }
            app_problems.relay(&self.problems);
            let first = match events
                .recv_timeout(self.sleep_for(&debouncer, !matches!(run.sandbox, Sandbox::Absent)))
            {
                Ok(path) => Some(path),
                Err(RecvTimeoutError::Timeout) => None,
                Err(RecvTimeoutError::Disconnected) => {
                    return Err(Error::Failed("the file watcher ended".to_owned()));
                }
            };
            for path in first.into_iter().chain(events.try_iter()) {
                let entrypoints = &self.report.sources.entrypoints_directory;
                for (file, change) in watching.contents.changes(&watching.trees.all, &path) {
                    assets::sync(&self.report, &file);
                    notices.note(&watching.trees, &file);
                    let found = (file.as_path(), change);
                    if batch.note(&watching.trees, &mut self.edits, entrypoints, found) {
                        debouncer.push(Instant::now());
                    }
                }
            }
            if debouncer.take(Instant::now()) {
                self.publish_status(problem_feed::Activity::Building, false);
                if let Err(error) = self.run_batch(&std::mem::take(&mut batch)) {
                    // One failed run must not end `dev`: the next edit runs again
                    eprintln!("A reload failed: {error}");
                }
                self.publish_status(problem_feed::Activity::Watching, true);
                if let Err(error) = watching.follow(&self.report.watch_folders) {
                    eprintln!("A folder the config names is not watched: {error}");
                }
            }
            if let Err(error) = self.show_lasting_build_error() {
                eprintln!("The build error could not be shown in the IDE: {error}");
            }
            self.heartbeat();
            if let Err(error) = self.check_ide_restart() {
                eprintln!("The restarted IDE could not be brought up to date: {error}");
            }
            if let Err(error) = self.check_install() {
                eprintln!("The new host could not be installed: {error}");
            }
            if let Some(Ended(status)) = run.sandbox.ended(&self.report)? {
                if let Some(status) = status.filter(|status| !status.success()) {
                    return Err(Error::Failed(format!("the test IDE ended with {status}")));
                }
                return Ok(ExitCode::SUCCESS);
            }
            // Between batches, so no build is cut short
            let is_handing_over =
                debouncer.deadline().is_none() && run.is_handed_over(&self.report);
            if is_handing_over {
                return Ok(ExitCode::SUCCESS);
            }
        }
    }
}

/// What the feed says when an IDE restarted: the blocked step and what is done about it.
fn skew_detail() -> String {
    "The IDE started again and loaded the plugin's installed host, which can be older than the build the app was made for: the app and the host then speak different protocol versions, and the app's hot update is refused.
Blocked step: the swap of the newest host into the running JVM, which nothing asked for until the IDE's start was noticed.
Done now: the newest host is swapped in; if classes are held, the held entry names them and a restart runs the whole build".to_owned()
}

fn gradle_exit(task: GradleTask, code: Option<i32>) -> Error {
    let code = code.map_or_else(|| "a signal".to_owned(), |code| code.to_string());
    Error::Failed(format!("gradle {} exited with {code}", task.name()))
}

pub(crate) fn run(options: &Options) -> Result<ExitCode> {
    let is_sandbox = options.forwarded.iter().any(|flag| flag == "--sandbox");
    // A run that builds beside the developer's own IDE yields the processor to it
    let priority = if is_sandbox {
        Priority::Normal
    } else {
        Priority::Background
    };
    let saves = Saves::watch(&first_prepare::project_root(&options.forwarded)?)?;
    let report = first_prepare::until_ready(&saves, || prepare::initial(options, priority))?;
    drop(saves);
    // Watching starts before the first build, so an edit made during it is not lost
    let (mut watching, events) = Watching::start(&report)?;
    let mut session = Session::new(options, report, priority);
    let sandbox = match (is_sandbox, options.is_adopting) {
        (true, false) => session.enter_sandbox()?,
        (true, true) => Sandbox::Adopted,
        (false, false) => {
            session.install()?;
            Sandbox::Absent
        }
        (false, true) => Sandbox::Absent,
    };
    // An edit's build is what the developer waits on: it runs at normal priority, the first build
    // beside the developer's own IDE alone yields the processor
    session.priority = Priority::Normal;
    assets::sync_all(&session.report);
    let run = Run::new(sandbox, options.is_supervised);
    session.serve(&mut watching, &events, run)
}

#[cfg(test)]
mod skew_tests {
    use crate::session::skew_detail;

    #[test]
    fn the_skew_entry_names_the_blocked_step_and_what_is_done() {
        let text = skew_detail();
        assert!(text.contains("Blocked step: the swap of the newest host"));
        assert!(text.contains("Done now"));
    }
}
