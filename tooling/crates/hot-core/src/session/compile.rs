//! Fetches, and the compiles the host is asked for. Nothing here waits: a module that needs the
//! compiler is finished when the answer arrives.

use std::time::{Duration, Instant};

use crate::error::{Error, Result};
use crate::files::store::{Load, Pending};
use crate::module_id::ModuleId;
use crate::protocol::{RequestId, ToHost};
use crate::session::{Outbox, Session};

/// How long the compiler has for one module.
const COMPILE_TIMEOUT: Duration = Duration::from_secs(60);

/// Who waits for a module being compiled.
#[derive(Debug, Clone, Copy)]
pub(super) enum Waiter {
    /// The host, which fetched it.
    Fetch(RequestId),
    /// A command being prepared.
    Command,
    /// The takeover of a running host.
    Adoption,
}

/// A module that waits for the compiler.
pub(super) struct Compiling {
    waiter: Waiter,
    pending: Pending,
    pub(super) deadline: Instant,
}

impl<O: Outbox> Session<O> {
    /// Answers a fetch, at once or when the compiler has done its part.
    pub(super) fn fetch(&mut self, request_id: RequestId, id: &ModuleId) -> Result<()> {
        // A dependency is the host's to import, unless the import asks something of the file
        // that only the server answers
        let is_foreign =
            !self.store.is_serving_dependencies() && id.is_dependency() && !id.has_query();
        let loaded = if is_foreign {
            Err(Error::Dependency(id.to_string()))
        } else {
            self.store.load(id)
        };
        match loaded {
            Ok(Load::Ready { is_new }) => self.answer(request_id, id, Ok(is_new)),
            Ok(Load::Compile { input, pending }) => {
                self.submit(Waiter::Fetch(request_id), &input, pending)?;
                Ok(())
            }
            Err(error) => self.answer(request_id, id, Err(error)),
        }
    }

    /// Asks the host to compile a module; the returned id is on the answer.
    pub(super) fn submit(
        &mut self,
        waiter: Waiter,
        source: &str,
        pending: Pending,
    ) -> Result<RequestId> {
        self.last_compile += 1;
        let request_id = RequestId(self.last_compile);
        let message = ToHost::Compile {
            request_id,
            id: &pending.id,
            source,
        };
        self.host.deliver(&message)?;
        let compiling = Compiling {
            waiter,
            pending,
            deadline: Instant::now() + COMPILE_TIMEOUT,
        };
        self.compiling.insert(request_id, compiling);
        Ok(request_id)
    }

    /// Records the other files the module of a compile under way was made from.
    pub(super) fn note_inputs(&mut self, request_id: RequestId, inputs: Vec<ModuleId>) {
        if let Some(compiling) = self.compiling.get(&request_id) {
            self.uncovered.extend(inputs.iter().cloned());
            self.store.set_inputs(&compiling.pending.id, inputs);
        }
    }

    /// Takes the compiler's answer; one that comes after it was given up on is dropped.
    pub(super) fn compiled(&mut self, request_id: RequestId, code: Result<String>) -> Result<()> {
        let Some(compiling) = self.compiling.remove(&request_id) else {
            return Ok(());
        };
        let id = compiling.pending.id.clone();
        let finished = self.store.finish(compiling.pending, code);
        match compiling.waiter {
            Waiter::Fetch(fetch) => self.answer(fetch, &id, finished),
            Waiter::Adoption => self.adopted(request_id, &id, finished),
            Waiter::Command => {
                self.prepared(request_id, &id, finished);
                self.send_prepared()
            }
        }
    }

    /// Fails what the compiler took too long for, so the host is not left waiting.
    pub(crate) fn expire_compiles(&mut self, now: Instant) -> Result<()> {
        let expired: Vec<(RequestId, String)> = self
            .compiling
            .iter()
            .filter(|(_, compiling)| compiling.deadline <= now)
            .map(|(request, compiling)| (*request, compiling.pending.id.to_string()))
            .collect();
        for (request_id, id) in expired {
            self.compiled(request_id, Err(Error::CompileTimeout(id)))?;
        }
        Ok(())
    }

    /// Sends a fetched module, or why there is none.
    fn answer(&mut self, request_id: RequestId, id: &ModuleId, loaded: Result<bool>) -> Result<()> {
        let is_new = match loaded {
            Ok(is_new) => is_new,
            Err(error) => {
                eprintln!("hot-core: {error}");
                let message = error.to_string();
                return self.host.deliver(&ToHost::Failed {
                    request_id,
                    message,
                });
            }
        };
        self.adopt(id, is_new);
        let Some(module) = self.store.module(id) else {
            return Ok(());
        };
        self.host.deliver(&ToHost::Module {
            request_id,
            id,
            code: module.code,
        })
    }
}
