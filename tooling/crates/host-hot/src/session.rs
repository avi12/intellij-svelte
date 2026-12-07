//! One `dev` run: prepare and install, then wait for edits. One build runs at a time; what arrives
//! meanwhile waits in the channel and makes exactly one more run. Between edits the loop sleeps.

use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::time::{Duration, Instant};

use crate::build::process::{self, GradleTask, Priority};
use crate::error::{Error, Result};
use crate::host::changes::{fingerprint, Edits};
use crate::host::failure::Failure;
use crate::host::snapshot::{self, Host};
use crate::jvm::attach::hot::{hand_before_start, rewrite_installed};
use crate::jvm::attach::ide::is_ide_running;
use crate::jvm::attach::install::{attach_plugin, installed_jar, sandbox_jar, swap_folder};
use crate::jvm::attach::swap::forget_handed;
use crate::options::Options;
use crate::report::Report;
use crate::watch::content::Contents;
use crate::watch::debounce::Debouncer;

mod batch;
mod console;
mod deploy;
mod handover;
mod prepare;
mod reload;

use batch::{Batch, Notices, Trees};
use console::Console;
use handover::{Ended, Run, Sandbox};

const CLOSE_POLL: Duration = Duration::from_secs(5);
const CHILD_POLL: Duration = Duration::from_millis(500);
/// How long the loop sleeps with nothing due.
const IDLE: Duration = Duration::from_secs(3600);

pub(crate) struct Session<'a> {
    options: &'a Options,
    report: Report,
    priority: Priority,
    /// The host project as the IDE runs it.
    running: Host,
    /// The last host project an attached IDE took what it could of, while a restart is needed.
    attempted: Option<Host>,
    said_pending: Option<Failure>,
    edits: Edits,
    /// When to look next whether the IDE closed, while a build waits for that.
    install_check: Option<Instant>,
}

impl<'a> Session<'a> {
    fn new(options: &'a Options, report: Report, priority: Priority) -> Self {
        Self {
            options,
            priority,
            running: snapshot::read(&report.host_directory),
            attempted: None,
            said_pending: None,
            edits: Edits::new(fingerprint(&report.sources)),
            install_check: None,
            report,
        }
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

    fn check_install(&mut self) -> Result<()> {
        let is_due = self.install_check.is_some_and(|due| Instant::now() >= due);
        let target = self.report.plugins_folder.as_ref();
        let Some((plugins, ide_home)) = target.zip(self.report.ide_home.as_ref()) else {
            return Ok(());
        };
        if !is_due {
            return Ok(());
        }
        let exchange = swap_folder(plugins);
        if is_ide_running(&exchange, ide_home) {
            self.install_check = Some(Instant::now() + CLOSE_POLL);
            return Ok(());
        }
        self.install_check = None;
        self.attach(plugins)?;
        forget_handed(&exchange);
        println!("The IDE is closed: the new host is installed for its next start");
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
        let exchange = swap_folder(&plugins);
        let is_held = installed_jar(&plugins, &self.report.plugin_name).is_some()
            && self
                .report
                .ide_home
                .as_ref()
                .is_some_and(|ide_home| is_ide_running(&exchange, ide_home));
        if is_held {
            self.install_once_closed();
            println!("Your IDE is running: this build installs itself once it is closed");
        } else {
            let target = self.attach(&plugins)?;
            forget_handed(&exchange);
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
        [debouncer.deadline(), self.install_check]
            .into_iter()
            .flatten()
            .map(|due| due.saturating_duration_since(now))
            // The app's output is printed as it comes, and a sandbox that ends is seen
            .chain(has_child.then_some(CHILD_POLL))
            .chain(Some(CHILD_POLL))
            .min()
            .unwrap_or(IDLE)
    }

    /// Waits for edits until the sandbox IDE, if any, exits, or the run is handed over.
    fn serve(
        &mut self,
        trees: &Trees,
        contents: &mut Contents,
        events: &Receiver<PathBuf>,
        mut run: Run,
    ) -> Result<ExitCode> {
        let mut debouncer = Debouncer::default();
        let mut batch = Batch::default();
        let mut notices = Notices::default();
        let exchange = self.report.plugins_folder.as_deref().map(swap_folder);
        let mut console = Console::new(exchange.as_deref().unwrap_or(&self.report.exchange));
        loop {
            console.print();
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
                for (file, change) in contents.changes(&trees.all, &path) {
                    notices.note(trees, &file);
                    if batch.note(trees, &mut self.edits, entrypoints, (&file, change)) {
                        debouncer.push(Instant::now());
                    }
                }
            }
            if debouncer.take(Instant::now()) {
                if let Err(error) = self.run_batch(&std::mem::take(&mut batch)) {
                    // One failed run must not end `dev`: the next edit runs again
                    eprintln!("A reload failed: {error}");
                }
            }
            if let Err(error) = self.check_install() {
                eprintln!("The new host could not be installed: {error}");
            }
            if let Some(Ended(status)) = run.sandbox.ended(&self.report)? {
                if let Some(status) = status.filter(|status| !status.success()) {
                    return Err(gradle_exit(GradleTask::RunIde, status.code()));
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

    /// Builds the sandbox and hands the agent the jar it starts the IDE with. A failed build is
    /// left to `runIde`, which says why.
    fn hand_rewritten(&self) -> Result<()> {
        let gradle = process::gradle(&self.report, GradleTask::PrepareSandbox, self.priority);
        let is_built = process::pass_through(gradle)?.success();
        let jar = sandbox_jar(&self.report.host_directory, &self.report.plugin_name);
        match jar.filter(|_| is_built) {
            Some(jar) => hand_before_start(&self.report.exchange, &jar),
            None => Ok(()),
        }
    }

    fn start_sandbox(&mut self) -> Result<Sandbox> {
        // A jar handed over in an earlier run is older code than the build the IDE starts with now
        forget_handed(&self.report.exchange);
        if self.options.is_hot_fields {
            self.hand_rewritten()?;
        }
        // The IDE a developer tries the plugin in is theirs to use: it is not slowed down
        let mut gradle = process::gradle(&self.report, GradleTask::RunIde, self.priority);
        gradle.args(
            self.report
                .ide_arguments
                .iter()
                .map(|argument| format!("--args={argument}")),
        );
        self.priority = Priority::Background;
        process::spawn(gradle).map(Sandbox::Spawned)
    }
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
    let Some(report) = prepare::initial(options, priority)? else {
        return Ok(ExitCode::FAILURE);
    };
    // Watching starts before the first build, so an edit made during it is not lost
    let trees = Trees::from_report(&report);
    let (_watcher, events) = crate::watch::watch(&trees.all)?;
    let mut contents = Contents::default();
    contents.scan(&trees.all);
    let mut session = Session::new(options, report, priority);
    let sandbox = match (is_sandbox, options.is_adopting) {
        (true, false) => session.start_sandbox()?,
        (true, true) => {
            session.priority = Priority::Background;
            Sandbox::Adopted
        }
        (false, false) => {
            session.install()?;
            Sandbox::Absent
        }
        (false, true) => Sandbox::Absent,
    };
    let run = Run::new(sandbox, options.is_supervised);
    session.serve(&trees, &mut contents, &events, run)
}
