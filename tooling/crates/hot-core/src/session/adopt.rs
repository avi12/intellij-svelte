//! Taking over a host that already runs the project's modules, when this server replaces another:
//! the graph is built from what the host holds, nothing runs again, and only the modules whose
//! files now build to other code are swapped.

use std::collections::HashSet;

use crate::error::Result;
use crate::files::store::Load;
use crate::module_id::ModuleId;
use crate::protocol::{AdoptedModule, RequestId};
use crate::session::compile::Waiter;
use crate::session::{Outbox, Session};

/// A takeover under way.
pub(super) struct Adopting {
    modules: Vec<AdoptedModule>,
    /// The compiles still under way.
    waiting: HashSet<RequestId>,
}

impl<O: Outbox> Session<O> {
    /// Builds every module the host runs, so the graph knows what the other server knew.
    pub(crate) fn take_over(&mut self, modules: Vec<AdoptedModule>) -> Result<()> {
        self.has_started = true;
        let mut waiting = HashSet::new();
        for module in &modules {
            match self.store.load(&module.id) {
                Ok(Load::Ready { is_new }) => self.adopt(&module.id, is_new),
                Ok(Load::Compile { input, pending }) => {
                    waiting.insert(self.submit(Waiter::Adoption, &input, pending)?);
                }
                // A file moved or deleted while the host ran its module: nothing to build
                Err(_) if !module.id.as_path().exists() => {}
                // The next change sends it again
                Err(error) => {
                    self.failures.say(&module.id, &error);
                    self.unsettled.insert(module.id.clone());
                }
            }
        }
        self.adopting = Some(Adopting { modules, waiting });
        self.finish_adoption()
    }

    /// Notes that a compile of the takeover has ended.
    pub(super) fn adopted(
        &mut self,
        request: RequestId,
        id: &ModuleId,
        finished: Result<bool>,
    ) -> Result<()> {
        match finished {
            Ok(is_new) => self.adopt(id, is_new),
            Err(error) => {
                self.failures.say(id, &error);
                self.unsettled.insert(id.clone());
            }
        }
        if let Some(adopting) = self.adopting.as_mut() {
            adopting.waiting.remove(&request);
        }
        self.finish_adoption()
    }

    /// Once every module is built: records what each accepts, and swaps what differs.
    fn finish_adoption(&mut self) -> Result<()> {
        let Some(adopting) = self
            .adopting
            .take_if(|adopting| adopting.waiting.is_empty())
        else {
            return Ok(());
        };
        let mut changed = Vec::new();
        for held in adopting.modules {
            if held.is_self_accepting {
                self.graph.accept(&held.id, None);
            }
            for dependency in held.accepted_dependencies {
                self.graph.accept(&held.id, Some(dependency));
            }
            let is_different = self
                .store
                .module(&held.id)
                .is_some_and(|built| built.code != held.code);
            if is_different {
                changed.push(held.id);
            }
        }
        if changed.is_empty() {
            return Ok(());
        }
        self.unsettled.extend(changed.iter().cloned());
        let propagation = self.graph.propagate(&changed);
        self.announce(propagation)
    }
}
