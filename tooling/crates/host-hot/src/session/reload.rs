//! From a batch of edits to what the IDE takes of them.

use std::collections::BTreeMap;
use std::time::Instant;

use crate::error::Result;
use crate::host::changes::fingerprint;
use crate::host::failure::{Failure, Reason, NOTICE_TITLE};
use crate::host::live_apply::{apply_live, summary, Changes, TIMING};
use crate::host::plan::{plan_for_ide, Action};
use crate::host::snapshot::{self, Host};
use crate::session::batch::Batch;
use crate::session::hold;
use crate::session::prepare::{self, Prepared};
use crate::session::Session;

/// Whether applying an edit may show a balloon: not when the edit has a failure that is shown.
const fn is_balloon_due(waiting: Option<&Failure>) -> bool {
    waiting.is_none()
}

/// Whether a framework that did not build now does.
fn forget_framework_failure(said: &mut Option<Failure>) -> bool {
    said.take_if(|said| said.reason == Reason::FrameworkBuildFailed)
        .is_some()
}

impl Session<'_> {
    pub(super) fn run_batch(&mut self, batch: &Batch) -> Result<()> {
        let script = self.report.framework.build_script.clone();
        let mut is_framework_fixed = false;
        if let Some(script) = script.filter(|_| batch.is_framework_edited) {
            if let Some(failure) = prepare::framework(self.options, self.priority, &script) {
                self.say_pending(failure)?;
            } else {
                is_framework_fixed = forget_framework_failure(&mut self.said_pending);
                self.build_recovered()?;
            }
        }
        // Taken even when the host is rebuilt anyway, so the next batch compares with this one
        let is_layout_changed = batch.is_plugin_edited && self.edits.take_layout_change();
        if is_layout_changed {
            self.fingerprints.forget_resolutions();
        }
        let is_plugin_changed = batch.is_plugin_edited
            && self
                .edits
                .take(fingerprint(&mut self.fingerprints, &self.report.sources));
        // Preparing is what rebuilds a stale addon: the toolchain one for itself, the runtime one for
        // the dev server, which swaps it in
        // A host edit made while the framework did not build was refused with its old `dist`
        // (preparing checks that both speak one protocol version), so a fix prepares it
        let is_reload_needed = is_framework_fixed || batch.is_generator_edited || is_plugin_changed;
        if is_reload_needed {
            self.reload()?;
        }
        Ok(())
    }

    /// Has the running host apply the changed files, and prints what it did; false when the IDE
    /// keeps what it had, which the developer was told, unless `waiting` is the failure of the same
    /// edit that they are told of anyway: one balloon for an edit, not one for each thing that
    /// failed.
    pub(super) fn apply_live(
        &mut self,
        changes: &Changes<'_>,
        started: Instant,
        waiting: Option<&Failure>,
    ) -> Result<bool> {
        let mut on_waiting = || println!("The IDE applies the edit once its open dialog closes");
        let exchange = &self.report.exchange;
        let answered = apply_live(exchange, changes, &mut on_waiting, TIMING)?;
        let Some(applied) = answered else {
            let detail = "if the IDE is still starting, it reads the edit as it loads";
            self.tell(&Failure::new(Reason::HostSilent, detail), waiting)?;
            return Ok(false);
        };
        for error in &applied.errors {
            eprintln!("  {error}");
        }
        if let Some(failure) = &applied.failure {
            self.tell(failure, waiting)?;
            return Ok(false);
        }
        println!("{}", summary(&applied, started.elapsed()));
        for note in &applied.notes {
            println!("  {note}");
        }
        Ok(true)
    }

    /// Says a failure of applying: in the IDE too, unless `waiting` is told there already.
    fn tell(&mut self, failure: &Failure, waiting: Option<&Failure>) -> Result<()> {
        if is_balloon_due(waiting) {
            return self.say_failure(failure);
        }
        eprintln!("{NOTICE_TITLE}: {}", failure.detail);
        Ok(())
    }

    /// The IDE now runs `host`.
    pub(super) fn took(&mut self, host: Host) {
        self.running = host;
        self.running_protocol = crate::session::status::host_protocol(&self.report.host_directory);
        self.forget_host_seen();
        self.attempted = None;
        self.said_pending = None;
        if let Err(error) = self.clear_standing() {
            eprintln!("A notification could not be cleared: {error}");
        }
    }

    /// Says what waits, once for as long as it stays the same.
    pub(super) fn say_pending(&mut self, failure: Failure) -> Result<()> {
        let is_said = self.said_pending.as_ref() == Some(&failure);
        if is_said {
            return Ok(());
        }
        self.say_failure(&failure)?;
        self.said_pending = Some(failure);
        Ok(())
    }

    fn reload(&mut self) -> Result<()> {
        let started = Instant::now();
        let prepared = Instant::now();
        let report = match prepare::again(self.options, self.priority, &self.report)? {
            Prepared::Ready(report) => {
                // The code builds again: the same error later is news
                self.said_pending
                    .take_if(|said| said.reason == Reason::UserCodeFailed);
                self.build_recovered()?;
                report
            }
            Prepared::UserCode(failure) => {
                self.edits.retry();
                return self.say_pending(failure);
            }
            Prepared::Failed => {
                self.edits.retry();
                return Ok(());
            }
        };
        println!("  Prepare: {:.1} s", prepared.elapsed().as_secs_f64());
        self.report.sources = report.sources;
        self.report.non_dynamic_points = report.non_dynamic_points;
        self.report.watch_folders = report.watch_folders;
        // Over the old ones: a regeneration does not know what only the run's start does, such as
        // the test IDE
        self.report.properties.extend(report.properties);
        let after = snapshot::read(&self.report.host_directory);
        let is_tried = self
            .attempted
            .as_ref()
            .is_some_and(|tried| tried.snapshot == after.snapshot);
        if is_tried {
            return Ok(());
        }
        let points = &self.report.non_dynamic_points;
        let is_non_dynamic = |name: &str| points.iter().any(|point| point == name);
        let partial = self
            .said_pending
            .as_ref()
            .is_some_and(Failure::is_partial)
            .then_some(self.attempted.as_ref())
            .flatten();
        let plan = plan_for_ide(&self.running, partial, &after, &is_non_dynamic, true);
        let wire = hold::wire_changes(&self.running, &after);
        self.hold_while_building(&wire);
        if !plan.stale_identity.is_empty() {
            println!(
                "The plugin's {} changed: the running IDE keeps the old one, because it reads them from the descriptor as it loads the plugin and has no way to change them afterwards. The new one shows at the IDE's next start",
                plan.stale_identity.join(", ")
            );
        }
        match &plan.action {
            Action::None => {
                self.said_pending = None;
                self.clear_standing()?;
            }
            Action::Live => {
                self.took(after);
                println!(
                    "Theme applied live in {:.1} s",
                    started.elapsed().as_secs_f64()
                );
            }
            Action::UserCode => {
                self.took(after);
                println!(
                    "Java classes replaced in {:.1} s: the next call loads them",
                    started.elapsed().as_secs_f64()
                );
            }
            Action::Apply => {
                let unchanged = BTreeMap::new();
                let changes = Changes {
                    files: &plan.changed,
                    is_code_old: false,
                    renewed: &unchanged,
                };
                let is_taken =
                    self.is_host_running() && self.apply_live(&changes, started, None)?;
                if is_taken {
                    self.took(after);
                } else if self.report.plugins_folder.is_some() {
                    // An attached IDE that is closed takes the build at its next start
                    return self.deploy(&plan, after, started);
                }
            }
            Action::Swap { .. } | Action::Pending | Action::Restart { .. } => {
                self.deploy(&plan, after, started)?;
            }
        }
        self.sync_hold(&wire);
        // After the IDE took the change, so building for its next start delays nothing on screen
        if plan.action.leaves_install_behind() {
            self.refresh_install()?;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use crate::host::failure::{Failure, Reason};
    use crate::session::reload::forget_framework_failure;
    use crate::session::reload::is_balloon_due;

    #[test]
    fn an_edit_with_a_failure_to_show_gets_one_balloon() {
        let held = Failure::new(Reason::ClassesHeld, "p.A");
        assert!(is_balloon_due(None));
        assert!(!is_balloon_due(Some(&held)));
    }

    #[test]
    fn a_framework_that_builds_again_has_the_refused_host_prepared() {
        let mut said = Some(Failure::new(Reason::FrameworkBuildFailed, "error"));
        assert!(forget_framework_failure(&mut said));
        assert_eq!(said, None);
        let mut other = Some(Failure::new(Reason::ClassesHeld, "p.A"));
        assert!(!forget_framework_failure(&mut other));
        assert!(other.is_some());
    }
}
