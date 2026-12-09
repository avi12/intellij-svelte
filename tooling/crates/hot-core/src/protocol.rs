//! The messages between the server and its host, one JSON value per line each way. The contract
//! is `PROTOCOL.md`; `tests/wire.json` holds one example of every message for both sides' tests.

use serde::{Deserialize, Serialize};

use crate::files::graph::Boundary;
use crate::module_id::ModuleId;

/// Matches a response to its request.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct RequestId(pub u64);

/// A module sent along with the command that needs it, so the host need not fetch it.
#[derive(Debug, Serialize)]
pub struct PushedModule<'a> {
    /// The module.
    pub id: &'a ModuleId,
    /// Its code.
    pub code: &'a str,
}

/// Server to host.
#[derive(Debug, Serialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ToHost<'a> {
    /// Run the entry.
    Start {
        /// The entry module.
        entry: &'a ModuleId,
    },
    /// The answer to a fetch.
    Module {
        /// The fetch.
        request_id: RequestId,
        /// The module.
        id: &'a ModuleId,
        /// Its code.
        code: &'a str,
    },
    /// A fetch that has no module.
    Failed {
        /// The fetch.
        request_id: RequestId,
        /// Why.
        message: String,
    },
    /// Turn a file that is no script into JavaScript.
    Compile {
        /// Repeated by the answer.
        request_id: RequestId,
        /// The file.
        id: &'a ModuleId,
        /// Its text.
        source: &'a str,
    },
    /// Swap the boundaries.
    Update {
        /// What to import again.
        boundaries: Vec<Boundary>,
        /// What to forget.
        invalidated: Vec<ModuleId>,
        /// The new code of what is invalidated, as far as it could be built.
        modules: Vec<PushedModule<'a>>,
    },
    /// Every change seen before the `sync` has had its command sent.
    Synced {
        /// The sync.
        request_id: RequestId,
    },
    /// Run the entry again.
    Restart {
        /// What to forget.
        invalidated: Vec<ModuleId>,
        /// The new code of what is invalidated, as far as it could be built.
        modules: Vec<PushedModule<'a>>,
    },
}

/// A module the host runs, as it tells a server that takes it over.
#[derive(Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AdoptedModule {
    /// The module.
    pub id: ModuleId,
    /// The code it runs, as the previous server sent it.
    pub code: String,
    /// Whether it takes its own updates.
    pub is_self_accepting: bool,
    /// The imports whose updates it takes.
    pub accepted_dependencies: Vec<ModuleId>,
}

/// Host to server.
#[derive(Debug, PartialEq, Eq, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum FromHost {
    /// What the host already runs: the answer to a server started with `--adopt`.
    Adopt {
        /// Every module it holds.
        modules: Vec<AdoptedModule>,
    },
    /// Ask for a module's code.
    Fetch {
        /// Repeated by the answer.
        request_id: RequestId,
        /// The module.
        id: ModuleId,
    },
    /// What a compile request became.
    Compiled {
        /// The request.
        request_id: RequestId,
        /// ESM JavaScript.
        code: String,
        /// Other files the code was made from: an edit of one compiles the module again.
        #[serde(default)]
        inputs: Vec<ModuleId>,
    },
    /// A compile request that failed.
    CompileFailed {
        /// The request.
        request_id: RequestId,
        /// The compiler's reason.
        message: String,
        /// The files read before it failed: an edit of one compiles the module again.
        #[serde(default)]
        inputs: Vec<ModuleId>,
    },
    /// A running module accepts updates.
    Accepts {
        /// The module.
        id: ModuleId,
        /// The import whose updates the module takes; none for its own.
        dependency: Option<ModuleId>,
    },
    /// How a command went.
    Applied {
        /// Whether the new modules run.
        is_ok: bool,
        /// Why not.
        message: Option<String>,
    },
    /// A module gives up on its own update.
    Invalidate {
        /// The module.
        id: ModuleId,
    },
    /// Modules whose code reads as before, but whose dependencies are new: they run again.
    Changed {
        /// The modules.
        ids: Vec<ModuleId>,
    },
    /// The running modules threw: the next change starts them afresh.
    Broken,
    /// Ask to be told when the changes made so far have had their commands sent.
    Sync {
        /// Repeated by the answer.
        request_id: RequestId,
    },
}

#[cfg(test)]
mod tests;
