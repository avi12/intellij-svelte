//! Builds the host with Gradle and gets what it can into the running IDE. Nothing here reloads
//! the plugin or restarts the IDE: what cannot arrive waits, and the developer is told.

use problem_feed::{Applied, Kind};
use std::collections::BTreeMap;
use std::time::{Duration, Instant};

use crate::build::output::{gradle_failure, is_stale_kotlin_cache, KOTLIN_CACHES};
use crate::build::process::{self, GradleTask};
use crate::build::timing::Phases;
use crate::error::Result;
use crate::host::failure::{Failure, Reason};
use crate::host::live_apply::Changes;
use crate::host::plan::{Action, Plan};
use crate::host::snapshot::Host;
use crate::jvm::attach::exchange::Exchange;
use crate::jvm::attach::ide::is_ide_running;
use crate::jvm::attach::install::{installed_jar, move_jars_aside, sandbox_jar, swap_folder};
use crate::jvm::attach::sandbox::composed_jar;
use crate::jvm::attach::swap::{shortfall, swap, Swapped};
use crate::session::Session;

/// What Gradle says when only the copy into the sandbox failed: the IDE holds the old jar.
const COPY_FAILED: &str = "Could not copy file";

/// What became of the classes of a change.
pub(super) enum Classes {
    /// All there, or there were none to bring; the classes whose instances are to be made again.
    Arrived(BTreeMap<String, String>),
    /// The IDE ran this build already: nothing was swapped.
    Same,
    Waiting(Failure, BTreeMap<String, String>),
    /// The build did not finish: why, for the pending line.
    BuildFailed(Failure),
}

impl Classes {
    /// Why classes wait, if any do, and which were renamed; nothing when the build failed.
    pub(super) fn waiting_and_renewed(self) -> Option<(Option<Failure>, BTreeMap<String, String>)> {
        match self {
            Self::BuildFailed(_) => None,
            Self::Arrived(renewed) => Some((None, renewed)),
            Self::Same => Some((None, BTreeMap::new())),
            Self::Waiting(failure, renewed) => Some((Some(failure), renewed)),
        }
    }
}

/// Why no class of this change may be swapped at all, before anything is tried.
fn blocked_by(plan: &Plan) -> Option<Failure> {
    match &plan.action {
        Action::Restart { reason } => Some(Failure::new(Reason::DescriptorChanged, reason.clone())),
        Action::Pending => Some(Failure::new(
            Reason::BuildSettingsChanged,
            plan.forced_by.join(", "),
        )),
        // A new dependency blocks nothing: the host links it into its class loader as it applies
        _ => None,
    }
}

/// Why the host did not build, as what waits: the IDE keeps the host it runs, and `dev` the app
/// that speaks to it.
fn build_failed(output: &str) -> Failure {
    Failure::new(Reason::HostBuildFailed, gradle_failure(output))
}

impl Session<'_> {
    /// Runs a Gradle task, once more after clearing Kotlin's incremental caches when only a stale
    /// one failed it, so that failure never reaches the developer.
    fn gradle(&self, task: GradleTask) -> (bool, String) {
        let (is_ok, output) = self.gradle_once(task);
        let is_retry_needed = !is_ok && is_stale_kotlin_cache(&output);
        if !is_retry_needed {
            return (is_ok, output);
        }
        let caches = self.report.host_directory.join(KOTLIN_CACHES);
        println!("  Kotlin's incremental cache was stale: cleared, building again");
        if let Err(error) = std::fs::remove_dir_all(&caches) {
            eprintln!("  {} could not be cleared: {error}", caches.display());
        }
        self.gradle_once(task)
    }

    fn gradle_once(&self, task: GradleTask) -> (bool, String) {
        let started = Instant::now();
        let built = process::capture(process::gradle(&self.report, task, self.priority));
        println!(
            "  Gradle {}: {:.1} s",
            task.name(),
            started.elapsed().as_secs_f64()
        );
        built
    }

    /// Rebuilds the plugin into a sandbox no IDE runs, for an attached run to install from; false
    /// when that failed, which is printed.
    fn prepare_sandbox(&mut self) -> Result<bool> {
        let (mut is_ok, mut output) = self.gradle(GradleTask::PrepareSandbox);
        let is_copy_failure = !is_ok && output.contains(COPY_FAILED);
        if is_copy_failure {
            move_jars_aside(&self.report.host_directory, &self.report.plugin_name)?;
            (is_ok, output) = self.gradle(GradleTask::PrepareSandbox);
        }
        if !is_ok {
            self.say_pending(build_failed(&output))?;
        }
        Ok(is_ok)
    }

    fn swap_attached(&self) -> Result<Classes> {
        let Some(plugins) = &self.report.plugins_folder else {
            return Ok(Classes::Arrived(BTreeMap::new()));
        };
        let installed = installed_jar(plugins, &self.report.plugin_name);
        let built = sandbox_jar(&self.report.host_directory, &self.report.plugin_name);
        let swapped = match installed.zip(built) {
            Some((installed, built)) => swap(
                &Exchange::for_run(&self.report),
                &installed,
                &built,
                self.options.is_hot_fields,
                self.ide_started(),
            )?,
            None => Swapped::Refused,
        };
        Ok(arrived(&swapped))
    }

    /// Writes no jar into the sandbox: the IDE would reload the plugin on seeing one.
    pub(super) fn swap_sandbox(&self) -> Result<Classes> {
        self.swap_sandbox_after(None)
    }

    /// As `swap_sandbox`, given the time the edit took to prepare, for the timing line.
    fn swap_sandbox_after(&self, prepare: Option<Duration>) -> Result<Classes> {
        let gradle_started = Instant::now();
        let (is_ok, output) = self.gradle(GradleTask::ComposedJar);
        let gradle = gradle_started.elapsed();
        if !is_ok {
            return Ok(Classes::BuildFailed(build_failed(&output)));
        }
        let installed = sandbox_jar(&self.report.host_directory, &self.report.plugin_name);
        let built = composed_jar(&self.report.host_directory);
        let swapped = match installed.zip(built) {
            Some((installed, built)) => {
                let is_hot_fields = self.options.is_hot_fields;
                let started = Instant::now();
                let swapped = swap(
                    &Exchange::for_run(&self.report),
                    &installed,
                    &built,
                    is_hot_fields,
                    None,
                )?;
                let phases = Phases {
                    prepare,
                    gradle: (GradleTask::ComposedJar.name(), gradle),
                    rewrite_and_swap: started.elapsed(),
                };
                println!("{}", phases.breakdown());
                println!("{}", Phases::report_line(&self.report.host_directory));
                swapped
            }
            None => Swapped::Refused,
        };
        Ok(arrived(&swapped))
    }

    /// Builds the plugin again for the IDE's next start, after a change the running IDE took
    /// without a build.
    pub(super) fn refresh_install(&mut self) -> Result<()> {
        let is_attached = self.report.plugins_folder.is_some();
        let is_prepared = is_attached && self.prepare_sandbox()?;
        if is_prepared {
            self.install_once_closed();
        }
        Ok(())
    }

    pub(super) fn is_host_running(&self) -> bool {
        let Some(plugins) = &self.report.plugins_folder else {
            return true;
        };
        let exchange = swap_folder(plugins, &self.report.plugin_name);
        self.report
            .ide_home
            .as_ref()
            .is_some_and(|ide_home| is_ide_running(&exchange, ide_home))
    }

    /// Records that the IDE took the edit: classes swapped in, or files registered.
    fn record_applied(&self, plan: &Plan, started: Instant) {
        let (kind, what) = if plan.has_code() {
            (Kind::Swap, "swapped classes")
        } else {
            (Kind::Descriptor, "applied descriptor")
        };
        let millis = started.elapsed().as_millis();
        let applied = Applied::new(kind, format!("host: {what} ({millis} ms)"));
        applied.record(&self.report.sources.root);
    }

    pub(super) fn deploy(&mut self, plan: &Plan, after: Host, started: Instant) -> Result<()> {
        let is_attached = self.report.plugins_folder.is_some();
        if is_attached {
            if !self.prepare_sandbox()? {
                return Ok(());
            }
            // The whole new build is there for the IDE's next start, whatever it takes now
            self.install_once_closed();
        }
        self.deliver(plan, after, started)
    }

    /// Gets a host that is built into the running IDE, as far as the IDE takes it.
    pub(super) fn deliver(&mut self, plan: &Plan, after: Host, started: Instant) -> Result<()> {
        let is_attached = self.report.plugins_folder.is_some();
        if self
            .said_pending
            .as_ref()
            .is_some_and(Failure::is_host_moved)
        {
            return Ok(());
        }
        let blocked = blocked_by(plan);
        let classes = match &blocked {
            Some(failure) => Classes::Waiting(failure.clone(), BTreeMap::new()),
            None if !plan.has_code() => Classes::Arrived(BTreeMap::new()),
            None if is_attached => self.swap_attached()?,
            None => self.swap_sandbox_after(Some(started.elapsed()))?,
        };
        if let Classes::BuildFailed(failure) = classes {
            // Said as what waits, so the app stays on the build the running host speaks
            return self.say_pending(failure);
        }
        let is_same = matches!(classes, Classes::Same);
        let Some((waiting, renewed)) = classes.waiting_and_renewed() else {
            return Ok(());
        };
        self.forget_host_seen();
        // The swap came first: a new class is then defined for the contributions that name it.
        // With the code still old, the contributions are left as they are
        let is_code_old = plan.has_code()
            && waiting
                .as_ref()
                .is_some_and(|failure| failure.reason != Reason::ClassesHeld);
        let applied = plan.applied();
        let has_files = !applied.is_empty() && plan.action != Action::Apply;
        let is_to_apply = (has_files || !renewed.is_empty()) && self.is_host_running();
        let changes = Changes {
            files: &applied,
            is_code_old,
            renewed: &renewed,
        };
        let is_moved = waiting.as_ref().is_some_and(Failure::is_host_moved);
        let is_applied =
            !is_to_apply || is_moved || self.apply_live(&changes, started, waiting.as_ref())?;
        match waiting {
            Some(failure) => {
                if failure.is_plugin_awaited() {
                    self.await_plugin(failure);
                } else {
                    self.say_pending(failure)?;
                }
                self.attempted = Some(after);
            }
            None if is_applied => {
                let is_news = !is_same || has_files;
                if is_news {
                    self.record_applied(plan, started);
                }
                self.took(after);
            }
            None => {}
        }
        Ok(())
    }
}

/// Whether the agent, which says `redefined=2 added=0`, had nothing to do.
fn is_nothing(said: &str) -> bool {
    said.split_whitespace()
        .filter_map(|word| word.split_once('='))
        .all(|(_, count)| count == "0")
}

fn arrived(swapped: &Swapped) -> Classes {
    let mut found = BTreeMap::new();
    if let Swapped::Yes { said, renewed, .. } = swapped {
        let is_same = said.as_deref().is_some_and(is_nothing)
            && renewed.is_empty()
            && shortfall(swapped).is_none();
        if is_same {
            println!("The IDE already runs this build of the host");
            return Classes::Same;
        }
        if let Some(said) = said {
            println!("Host classes swapped in place: {said}");
        }
        found.clone_from(renewed);
    }
    match shortfall(swapped) {
        Some(failure) => Classes::Waiting(failure, found),
        None => Classes::Arrived(found),
    }
}

#[cfg(test)]
mod tests;
