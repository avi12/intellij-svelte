//! The state of one served project and the answer to each thing that happens to it.

use std::collections::{BTreeSet, HashMap, VecDeque};
use std::path::PathBuf;
use std::time::Instant;

use crate::error::{Error, Result};
use crate::files::graph::{Acceptance, ModuleGraph, Propagation};
use crate::files::store::ModuleStore;
use crate::files::watch::Batch;
use crate::module_id::ModuleId;
use crate::protocol::{FromHost, RequestId, ToHost};

mod adopt;
mod applied;
mod compile;
mod failures;
mod problems;
mod update;

use adopt::Adopting;
use applied::Sent;
use compile::Compiling;
use failures::Failures;
pub(crate) use problems::Problems;
use update::Preparing;

/// Where messages to the host go: the seam between the session and whatever carries them.
pub(crate) trait Outbox {
    fn deliver(&mut self, message: &ToHost<'_>) -> Result<()>;
}

pub(crate) struct Session<O> {
    graph: ModuleGraph,
    store: ModuleStore,
    host: O,
    compiling: HashMap<RequestId, Compiling>,
    last_compile: u64,
    /// The takeover of a running host, while its modules are built.
    adopting: Option<Adopting>,
    /// Commands whose modules are still being built, oldest first.
    preparing: VecDeque<Preparing>,
    /// Modules whose acceptance was forgotten for new code, restored if that code fails to run.
    replaced: Vec<(ModuleId, Acceptance)>,
    /// Changed modules the host has not run successfully: the next change sends them again.
    unsettled: BTreeSet<ModuleId>,
    /// Modules the compiler never answered for: the next change of any file builds them again.
    unanswered: BTreeSet<ModuleId>,
    /// Inputs compilers named, and imports, that the server has not seen to watching.
    uncovered: Vec<ModuleId>,
    /// The entry never ran, or what runs is broken: only starting over mends it.
    is_restart_needed: bool,
    has_started: bool,
    /// Commands the host has not yet reported as applied.
    unapplied: u32,
    /// What was sent and not yet reported applied, oldest first; `None` for the start.
    sent: VecDeque<Option<Sent>>,
    /// The files of the change being announced, for the line said when it is applied.
    edited: Vec<String>,
    /// The project folder an applied edit is recorded in; none in tests.
    root: Option<PathBuf>,
    /// The modules that do not build, as the terminal was told.
    failures: Failures,
    /// Where a failed update is told too, for coding agents; none in tests.
    problems: Option<Problems>,
}

impl<O: Outbox> Session<O> {
    pub(crate) fn new(entry: ModuleId, store: ModuleStore, host: O) -> Self {
        Self {
            graph: ModuleGraph::new(entry),
            store,
            host,
            compiling: HashMap::new(),
            last_compile: 0,
            adopting: None,
            preparing: VecDeque::new(),
            replaced: Vec::new(),
            unsettled: BTreeSet::new(),
            unanswered: BTreeSet::new(),
            uncovered: Vec::new(),
            is_restart_needed: false,
            has_started: false,
            unapplied: 0,
            sent: VecDeque::new(),
            edited: Vec::new(),
            root: None,
            failures: Failures::default(),
            problems: None,
        }
    }

    /// Tells `problems` of the updates that fail, and of the next one that applies.
    pub(crate) fn telling(self, problems: Problems) -> Self {
        Self {
            problems: Some(problems),
            ..self
        }
    }

    /// Says each applied command on the console and records it in the project at `root`.
    pub(crate) fn reporting(self, root: PathBuf) -> Self {
        Self {
            root: Some(root),
            ..self
        }
    }

    pub(crate) fn start(&mut self) -> Result<()> {
        let entry = self.graph.entry().clone();
        self.unapplied += 1;
        self.sent.push_back(None);
        self.host.deliver(&ToHost::Start { entry: &entry })
    }

    /// Whether the host still works on a command, so its modules may not have accepted yet, or
    /// a module is still being compiled: a change must wait for both.
    pub(crate) fn is_busy(&self) -> bool {
        self.unapplied > 0 || !self.compiling.is_empty() || !self.preparing.is_empty()
    }

    /// Whether a command a change called for is not yet sent.
    pub(crate) fn is_preparing(&self) -> bool {
        !self.preparing.is_empty()
    }

    pub(crate) fn synced(&mut self, request_id: RequestId) -> Result<()> {
        self.host.deliver(&ToHost::Synced { request_id })
    }

    /// Stops waiting for a host that never answered.
    pub(crate) fn give_up_waiting(&mut self) {
        self.unapplied = 0;
        self.sent.clear();
        self.replaced.clear();
    }

    /// The files named since this was last asked, which may lie outside the watched folders.
    pub(crate) fn take_uncovered(&mut self) -> Vec<ModuleId> {
        std::mem::take(&mut self.uncovered)
    }

    pub(crate) fn receive(&mut self, message: FromHost) -> Result<()> {
        match message {
            FromHost::Fetch { request_id, id } => self.fetch(request_id, &id),
            FromHost::Adopt { modules } => self.take_over(modules),
            FromHost::Compiled {
                request_id,
                code,
                inputs,
            } => {
                self.note_inputs(request_id, inputs);
                self.compiled(request_id, Ok(code))
            }
            FromHost::CompileFailed {
                request_id,
                message,
                inputs,
            } => {
                // A failure that names none leaves those of the last build to mend it
                if !inputs.is_empty() {
                    self.note_inputs(request_id, inputs);
                }
                self.compiled(request_id, Err(Error::Compile(message)))
            }
            FromHost::Accepts { id, dependency } => {
                self.graph.accept(&id, dependency);
                Ok(())
            }
            FromHost::Applied { is_ok, message } => {
                self.applied(is_ok, message);
                Ok(())
            }
            // The server answers it: only it knows which changes are still on their way
            FromHost::Sync { .. } => Ok(()),
            FromHost::Broken => {
                self.is_restart_needed = true;
                Ok(())
            }
            FromHost::Invalidate { id } => {
                let propagation = self.graph.invalidate(&id);
                self.announce(propagation)
            }
            FromHost::Changed { ids } => self.run_again(&ids),
        }
    }

    /// Sends the update for modules that must run again though their files read as before.
    fn run_again(&mut self, ids: &[ModuleId]) -> Result<()> {
        if ids.is_empty() {
            return Ok(());
        }
        // A compiler that was installed again makes other code of the same source
        for id in ids {
            self.store.mark_stale(id);
        }
        // An install may also have moved a package, which changes what other imports resolve to
        let mut changed = self.store.refresh(true);
        changed.extend(ids.iter().cloned());
        let changed: Vec<ModuleId> = changed.into_iter().collect();
        let propagation = self.graph.propagate(&changed);
        self.announce(propagation)
    }

    fn applied(&mut self, is_ok: bool, message: Option<String>) {
        self.unapplied = self.unapplied.saturating_sub(1);
        let sent = self.sent.pop_front().flatten();
        if !is_ok {
            for (id, acceptance) in self.replaced.drain(..) {
                self.graph.restore_acceptance(&id, acceptance);
            }
            self.is_restart_needed |= !self.has_started;
            let message = message.unwrap_or_default();
            eprintln!("hot-core: update failed: {message}");
            if let Some(problems) = self.problems.as_mut() {
                problems.failed(&message);
            }
            return;
        }
        self.has_started = true;
        if let Some((sent, root)) = sent.zip(self.root.as_deref()) {
            sent.applied(root);
        }
        if let Some(problems) = self.problems.as_mut() {
            problems.applied();
        }
        let is_all_applied = self.unapplied == 0;
        if is_all_applied {
            self.replaced.clear();
            self.unsettled.clear();
        }
    }

    /// Sends the update a batch of file changes calls for, if any.
    pub(crate) fn change(&mut self, batch: &Batch) -> Result<()> {
        let mut changed = self.store.refresh(batch.is_structural);
        for path in &batch.paths {
            let path = ModuleId::from_path(path)?;
            changed.extend(self.store.outdate(&path));
            let affected = self.graph.ids_within(&path);
            changed.extend(affected.filter(|id| self.store.has_changed(id)).cloned());
        }
        // The entry is generated: a removed file it still imports (an entrypoint) is gone for good
        // once the entry is written again, and until then what changed waits for that
        let removed = self.graph.removed_from_under_the_entry();
        self.graph.release_imports_of_removed(&changed);
        changed.extend(std::mem::take(&mut self.unanswered));
        changed.retain(|id| !self.graph.is_gone(id));
        let entry = self.graph.entry();
        // A globbing entry reads the same: only its expansion says it has dropped the removed file
        let is_entry_new = self.store.has_changed(entry)
            || changed.contains(entry)
            || self.unsettled.contains(entry);
        let is_entry_behind = !removed.is_empty() && !is_entry_new;
        if is_entry_behind {
            let waiting: Vec<&str> = removed.iter().map(ModuleId::as_str).collect();
            eprintln!(
                "hot-core: changes wait until the entry no longer imports {}",
                waiting.join(", ")
            );
            self.unsettled.extend(changed);
            return Ok(());
        }
        if changed.is_empty() {
            return Ok(());
        }
        changed.extend(self.unsettled.iter().cloned());
        self.graph.answer_for_removed(&mut changed);
        self.unsettled.clone_from(&changed);
        let changed: Vec<ModuleId> = changed.into_iter().collect();
        let propagation = if !std::mem::take(&mut self.is_restart_needed) {
            self.graph.propagate(&changed)
        } else if self.has_started {
            self.graph.restart(&changed)
        } else {
            // Nothing ran, so there is nothing to keep
            let invalidated = self.graph.ids().cloned().collect();
            Propagation::Restart { invalidated }
        };
        self.edited = changed.iter().map(|id| id.as_str().to_owned()).collect();
        self.announce(propagation)
    }

    /// Notes what a freshly loaded module imports; new code says again whether it accepts
    /// updates.
    fn adopt(&mut self, id: &ModuleId, is_new: bool) {
        let Some(module) = self.store.module(id) else {
            return;
        };
        self.failures.forget(id);
        self.graph.set_imports(id, module.imports);
        // A tsconfig path may lead out of the project, at any time
        self.uncovered.extend(module.imports.iter().cloned());
        if is_new {
            if let Some(acceptance) = self.graph.take_acceptance(id) {
                self.replaced.push((id.clone(), acceptance));
            }
        }
    }

    /// When the oldest compile under way is given up on.
    pub(crate) fn compile_deadline(&self) -> Option<Instant> {
        self.compiling
            .values()
            .map(|compiling| compiling.deadline)
            .min()
    }
}

#[cfg(test)]
mod tests;
