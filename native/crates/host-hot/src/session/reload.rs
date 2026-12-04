//! From a batch of edits to what the IDE takes of them.

use std::time::Instant;

use crate::error::Result;
use crate::host::changes::fingerprint;
use crate::host::failure::{ide_build, Failure, Ide, NOTICE_TITLE};
use crate::host::live_apply::{apply_live, notify, summary, Notice, Timing, TIMING};
use crate::host::plan::{forced_by_text, plan, Action, Plan};
use crate::host::snapshot::{self, Host};
use crate::session::batch::Batch;
use crate::session::{prepare, Session};

/// A host that does not read a notice soon is not running, and the console already said it.
const NOTICE_TIMING: Timing = Timing {
    receipt: std::time::Duration::from_secs(2),
    ..TIMING
};

/// What a request to apply came to.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum LiveApply {
    Applied,
    /// The host could not, and said why; the developer was told.
    Failed,
    Unanswered,
}

impl Session<'_> {
    pub(super) fn run_batch(&mut self, batch: &Batch) -> Result<()> {
        let script = self.report.framework.build_script.clone();
        if let Some(script) = script.filter(|_| batch.is_framework_edited) {
            prepare::framework(self.options, self.priority, &script);
        }
        // Taken even when the host is rebuilt anyway, so the next batch compares with this one
        let is_plugin_changed =
            batch.is_plugin_edited && self.edits.take(fingerprint(&self.report.sources));
        // Preparing is what rebuilds a stale addon: the toolchain one for itself, the runtime one for
        // the dev server, which swaps it in
        let is_reload_needed = batch.is_generator_edited || is_plugin_changed;
        if is_reload_needed {
            self.reload()?;
        }
        Ok(())
    }

    /// Has the running host apply the changed files, and prints what it did.
    pub(super) fn apply_live(&self, changed: &[String], started: Instant) -> Result<LiveApply> {
        let mut on_waiting = || println!("The IDE applies the edit once its open dialog closes");
        let Some(applied) = apply_live(&self.report.exchange, changed, &mut on_waiting, TIMING)?
        else {
            return Ok(LiveApply::Unanswered);
        };
        for error in &applied.errors {
            eprintln!("  {error}");
        }
        if let Some(failure) = &applied.failure {
            self.say_failure(failure)?;
            return Ok(LiveApply::Failed);
        }
        println!("{}", summary(&applied, started.elapsed()));
        for note in &applied.notes {
            println!("  {note}");
        }
        Ok(LiveApply::Applied)
    }

    /// Says in the console and in the IDE why the old code still runs, and what to do.
    pub(super) fn say_failure(&self, failure: &Failure) -> Result<()> {
        let ide = if self.report.plugins_folder.is_some() {
            Ide::Attached
        } else {
            Ide::Sandbox
        };
        let text = failure.message(&ide_build(self.report.ide_home.as_deref()), ide);
        eprintln!("{NOTICE_TITLE}: {text}");
        let notice = Notice {
            title: NOTICE_TITLE,
            text: &text,
        };
        notify(&self.report.exchange, notice, NOTICE_TIMING)
    }

    /// The IDE now runs `host`.
    pub(super) fn took(&mut self, host: Host) {
        self.running = host;
        self.attempted = None;
        self.reported_restart = None;
    }

    fn say_restart(&mut self, reason: &str, plan: &Plan) {
        let is_said = self.reported_restart.as_deref() == Some(reason);
        if is_said {
            return;
        }
        self.reported_restart = Some(reason.to_owned());
        let fix = if self.report.plugins_folder.is_none() {
            "Stop `dev` and run it again; the rest of the edits apply live."
        } else {
            "Stop `dev`, quit your IDE, run `dev` again and start the IDE."
        };
        eprintln!(
            "Restart needed: {reason}. {fix}{}",
            forced_by_text(&plan.forced_by)
        );
    }

    fn reload(&mut self) -> Result<()> {
        let started = Instant::now();
        let Some(report) = prepare::again(self.options, self.priority, &self.report)? else {
            return Ok(());
        };
        self.report.sources = report.sources;
        self.report.non_dynamic_points = report.non_dynamic_points;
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
        let plan = plan(&self.running, &after, &is_non_dynamic, true);
        let is_attached = self.report.plugins_folder.is_some();
        match &plan.action {
            Action::None => self.reported_restart = None,
            Action::Live => {
                self.took(after);
                println!(
                    "Theme applied live in {:.1} s",
                    started.elapsed().as_secs_f64()
                );
            }
            Action::Restart { reason } => {
                self.say_restart(reason, &plan);
                // What can apply still does: an attached IDE's plugin is never reloaded
                if is_attached {
                    self.deploy_attached(&plan, started)?;
                    self.attempted = Some(after);
                }
            }
            Action::Apply => {
                match self.apply_live(&plan.changed, started)? {
                    LiveApply::Applied => {
                        self.took(after);
                        return Ok(());
                    }
                    LiveApply::Failed => {
                        self.attempted = Some(after);
                        return Ok(());
                    }
                    LiveApply::Unanswered => {}
                }
                if is_attached {
                    println!("The running host did not apply the edit");
                } else {
                    println!(
                        "The running host did not apply the edit; reloading the plugin instead"
                    );
                }
                self.deploy(&plan, after, started)?;
            }
            Action::Swap { .. } | Action::Reload => self.deploy(&plan, after, started)?,
        }
        Ok(())
    }
}
