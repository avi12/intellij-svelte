//! Commands that swap modules. The new code goes along with the command, so the host asks for
//! nothing: a command is sent once every module it invalidates is built.

use std::collections::HashSet;

use crate::error::{Error, Result};
use crate::files::graph::Propagation;
use crate::files::store::Load;
use crate::module_id::ModuleId;
use crate::protocol::{PushedModule, RequestId, ToHost};
use crate::session::applied::Sent;
use crate::session::compile::Waiter;
use crate::session::{Outbox, Session};
use problem_feed::Kind;

/// A command whose modules are being built.
pub(super) struct Preparing {
    propagation: Propagation,
    /// The compiles still under way.
    waiting: HashSet<RequestId>,
    /// The modules built, which go with the command.
    built: Vec<ModuleId>,
    /// The files whose edit called for the command.
    edited: Vec<String>,
}

impl<O: Outbox> Session<O> {
    /// Builds what a propagation invalidates, then sends it. A module that fails is left out: the
    /// host fetches it and learns why.
    pub(super) fn announce(&mut self, propagation: Propagation) -> Result<()> {
        let mut waiting = HashSet::new();
        let mut built = Vec::new();
        for id in propagation.invalidated() {
            self.failures.forget(id);
            match self.store.load(id) {
                Ok(Load::Ready { is_new }) => {
                    self.adopt(id, is_new);
                    built.push(id.clone());
                }
                Ok(Load::Compile { input, pending }) => {
                    waiting.insert(self.submit(Waiter::Command, &input, pending)?);
                }
                // A removed file has no code to send, and that is no failure
                Err(_) if !id.as_path().exists() => {}
                Err(error) => self.failures.say(id, &error),
            }
        }
        let edited = std::mem::take(&mut self.edited);
        self.preparing.push_back(Preparing {
            propagation,
            waiting,
            built,
            edited,
        });
        self.send_prepared()
    }

    /// Notes that a compile a command waited for has ended.
    pub(super) fn prepared(&mut self, request: RequestId, id: &ModuleId, finished: Result<bool>) {
        let is_built = match finished {
            Ok(is_new) => {
                self.adopt(id, is_new);
                true
            }
            Err(error) => {
                self.failures.say(id, &error);
                if matches!(error, Error::CompileTimeout(_)) {
                    self.store.mark_stale(id);
                    self.unanswered.insert(id.clone());
                }
                false
            }
        };
        let owner = self
            .preparing
            .iter_mut()
            .find(|preparing| preparing.waiting.contains(&request));
        if let Some(preparing) = owner {
            preparing.waiting.remove(&request);
            if is_built {
                preparing.built.push(id.clone());
            }
        }
    }

    /// Sends the commands that are ready, in the order they were announced.
    pub(super) fn send_prepared(&mut self) -> Result<()> {
        while let Some(Preparing {
            propagation,
            built,
            edited,
            ..
        }) = self.next_ready()
        {
            let modules: Vec<PushedModule<'_>> = built
                .iter()
                .filter_map(|id| {
                    let code = self.store.module(id)?.code;
                    Some(PushedModule { id, code })
                })
                .collect();
            let invalidated = propagation.invalidated();
            let (files, dependents) = if edited.is_empty() {
                (
                    invalidated
                        .iter()
                        .map(|id| id.as_str().to_owned())
                        .collect(),
                    0,
                )
            } else {
                let dependents = invalidated.len().saturating_sub(edited.len());
                (edited, dependents)
            };
            let kind = match propagation {
                Propagation::Update { .. } => Kind::Update,
                Propagation::Restart { .. } => Kind::Restart,
            };
            self.sent
                .push_back(Some(Sent::new(kind, files, dependents, modules.len())));
            let message = match propagation {
                Propagation::Update {
                    boundaries,
                    invalidated,
                } => ToHost::Update {
                    boundaries,
                    invalidated,
                    modules,
                },
                Propagation::Restart { invalidated } => ToHost::Restart {
                    invalidated,
                    modules,
                },
            };
            self.unapplied += 1;
            self.host.deliver(&message)?;
        }
        Ok(())
    }

    fn next_ready(&mut self) -> Option<Preparing> {
        let is_ready = self.preparing.front()?.waiting.is_empty();
        is_ready.then(|| self.preparing.pop_front()).flatten()
    }
}
