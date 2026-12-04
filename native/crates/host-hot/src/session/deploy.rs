//! Builds the host with Gradle and gets it into the IDE without restarting it.

use std::path::Path;
use std::thread;
use std::time::{Duration, Instant, SystemTime};

use crate::build::output::gradle_failure;
use crate::build::process::{self, GradleTask};
use crate::error::Result;
use crate::host::failure::{Failure, Reason};
use crate::host::loaded::{rebuilt_since_ms, wait_until_loaded, Probe};
use crate::host::plan::{forced_by_text, Action, Plan};
use crate::host::snapshot::Host;
use crate::jvm::attach::ide::{is_agent_alive, is_ide_running};
use crate::jvm::attach::install::{installed_jar, move_jars_aside, sandbox_jar, swap_folder};
use crate::jvm::attach::sandbox::{composed_jar, jar_times_ms, load_stamp_ms, millis, touch_jars};
use crate::jvm::attach::swap::{held_lines, swap, Swapped};
use crate::session::reload::LiveApply;
use crate::session::Session;

/// What Gradle says when only the copy into the sandbox failed: the IDE holds the old jar.
const COPY_FAILED: &str = "Could not copy file";

struct Sandbox<'a>(&'a Path);

impl Probe for Sandbox<'_> {
    fn stamp_ms(&mut self) -> Option<u128> {
        load_stamp_ms(self.0)
    }

    fn now_ms(&mut self) -> u128 {
        millis(SystemTime::now())
    }

    fn wait(&mut self, pause: Duration) {
        thread::sleep(pause);
    }

    fn nudge(&mut self) {
        touch_jars(self.0);
    }
}

fn seconds(started: Instant) -> String {
    format!("{:.1} s", started.elapsed().as_secs_f64())
}

fn say_build_failed(output: &str) {
    eprintln!(
        "Host build failed, the IDE keeps the previous one:\n{}",
        gradle_failure(output)
    );
}

impl Session<'_> {
    fn gradle(&self, task: GradleTask) -> (bool, String) {
        process::capture(process::gradle(&self.report, task, self.priority))
    }

    /// Rebuilds the plugin into the sandbox; false when that failed, which is printed.
    fn prepare_sandbox(&self) -> Result<bool> {
        let (mut is_ok, mut output) = self.gradle(GradleTask::PrepareSandbox);
        let is_copy_failure = !is_ok && output.contains(COPY_FAILED);
        if is_copy_failure {
            move_jars_aside(&self.report.host_directory, &self.report.plugin_name)?;
            (is_ok, output) = self.gradle(GradleTask::PrepareSandbox);
        }
        if !is_ok {
            say_build_failed(&output);
        }
        Ok(is_ok)
    }

    pub(super) fn deploy(&mut self, plan: &Plan, after: Host, started: Instant) -> Result<()> {
        if self.report.plugins_folder.is_some() {
            if self.deploy_attached(plan, started)? {
                self.took(after);
            }
            return Ok(());
        }
        self.deploy_sandbox(plan, after, started)
    }

    fn pending(&mut self, reason: &str) {
        self.install_once_closed();
        println!(
            "Pending until you restart the IDE: {reason}; the new host installs itself once the \
             IDE is closed. The rest of the edits apply live."
        );
    }

    /// Gets what the developer's running IDE can take into it; false when the build or the swap
    /// failed.
    pub(super) fn deploy_attached(&mut self, plan: &Plan, started: Instant) -> Result<bool> {
        let Some(plugins) = self.report.plugins_folder.clone() else {
            return Ok(false);
        };
        if !self.prepare_sandbox()? {
            return Ok(false);
        }
        println!(
            "Host rebuilt in {}{}",
            seconds(started),
            forced_by_text(&plan.forced_by)
        );
        let exchange = swap_folder(&plugins);
        let installed = installed_jar(&plugins, &self.report.plugin_name);
        let built = sandbox_jar(&self.report.host_directory, &self.report.plugin_name);
        if plan.has_new_dependencies {
            self.pending(
                "plugin.xml's dependencies changed, so no class is swapped, as one could need them",
            );
        } else {
            let swapped = match installed.zip(built) {
                Some((installed, built)) => swap(&exchange, &installed, &built)?,
                None => Swapped::Refused,
            };
            if let Swapped::Failed(failure) = &swapped {
                // Nothing else applies: a contribution could need the classes that did not arrive
                self.install_once_closed();
                self.say_failure(failure)?;
                return Ok(false);
            }
            self.report_swap(swapped);
        }
        // The swap comes first: a new class is then defined for the contributions that name it
        let applied = plan.applied();
        let is_running = self
            .report
            .ide_home
            .as_ref()
            .is_some_and(|ide_home| is_ide_running(&exchange, ide_home));
        let is_to_apply = !applied.is_empty() && is_running && plan.action != Action::Apply;
        let is_unapplied =
            is_to_apply && self.apply_live(&applied, started)? == LiveApply::Unanswered;
        if is_unapplied {
            println!("The running host did not apply the edit");
        }
        Ok(true)
    }

    fn report_swap(&mut self, swapped: Swapped) {
        let Swapped::Yes { said, held } = swapped else {
            self.pending("the running IDE's hot-swap agent did not take the classes");
            return;
        };
        if let Some(said) = said {
            println!("Host swapped in place: {said}");
        }
        if !held.is_empty() {
            self.pending("the classes listed below cannot be swapped into a running IDE");
            println!("{}", held_lines(&held));
        }
    }

    /// Swaps the host's classes alone into a sandbox IDE; false when no agent took them.
    fn swap_sandbox(&mut self, plan: &Plan, after: &Host, started: Instant) -> Result<bool> {
        let installed = sandbox_jar(&self.report.host_directory, &self.report.plugin_name);
        let Some(installed) = installed else {
            return Ok(false);
        };
        let (is_ok, output) = self.gradle(GradleTask::ComposedJar);
        if !is_ok {
            say_build_failed(&output);
            return Ok(true);
        }
        let Some(built) = composed_jar(&self.report.host_directory) else {
            return Ok(false);
        };
        let (said, held) = match swap(&self.report.exchange, &installed, &built)? {
            Swapped::Yes { said, held } => (said, held),
            Swapped::Refused => return Ok(false),
            Swapped::Failed(failure) => {
                self.say_failure(&failure)?;
                self.attempted = Some(after.clone());
                return Ok(true);
            }
        };
        if let Some(said) = said {
            println!("Host classes swapped in {}: {said}", seconds(started));
        }
        if !held.is_empty() {
            println!(
                "Pending until you restart `dev`: these classes cannot be swapped into a running \
                 IDE:\n{}",
                held_lines(&held)
            );
        }
        // A new class (a generated shim) is defined now, so what names it can be registered
        let is_apply_due = plan.action == (Action::Swap { is_applied: true });
        let applied = if is_apply_due {
            self.apply_live(&plan.changed, started)?
        } else {
            LiveApply::Applied
        };
        match applied {
            LiveApply::Applied => self.took(after.clone()),
            LiveApply::Failed => self.attempted = Some(after.clone()),
            LiveApply::Unanswered => return Ok(false),
        }
        Ok(true)
    }

    fn deploy_sandbox(&mut self, plan: &Plan, after: Host, started: Instant) -> Result<()> {
        if matches!(plan.action, Action::Swap { .. }) {
            if self.swap_sandbox(plan, &after, started)? {
                return Ok(());
            }
            println!("The classes could not be swapped in place; reloading the plugin instead");
        }
        if !self.prepare_sandbox()? {
            return Ok(());
        }
        self.took(after);
        println!(
            "Host rebuilt in {}{}",
            seconds(started),
            forced_by_text(&plan.forced_by)
        );
        // The IDE unloads the old plugin before it loads the new one, which can take long
        let host = &self.report.host_directory;
        let started_ms = millis(SystemTime::now()).saturating_sub(started.elapsed().as_millis());
        // Read before the first nudge, which moves the jars' times
        let since = rebuilt_since_ms(started_ms, &jar_times_ms(host));
        if wait_until_loaded(&mut Sandbox(host), since) {
            println!("Host reloaded in the IDE");
        } else if is_agent_alive(&self.report.exchange) {
            let detail = "it has not reported loading the new one";
            self.say_failure(&Failure::new(Reason::UnloadRefused, detail))?;
        } else {
            println!("The IDE has not reported the reload yet; carrying on");
        }
        Ok(())
    }
}
