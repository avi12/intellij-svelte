//! The messages: the core's (`PROTOCOL.md`, read and written here from the host's side) and the
//! pages'.

use hot_core::ModuleId;
use serde::{Deserialize, Serialize};

/// A boundary of an update, as the core names it.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Boundary {
    pub(crate) id: String,
    pub(crate) accepted_by: String,
}

/// A module a command carries: one that was built. Its code is left out; pages fetch it by URL.
#[derive(Debug, Deserialize)]
pub(crate) struct Built {
    pub(crate) id: String,
}

/// Core to host.
#[derive(Debug, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub(crate) enum FromCore {
    Start {},
    Module {
        request_id: u64,
        code: String,
    },
    Failed {
        request_id: u64,
        message: String,
    },
    Compile {
        request_id: u64,
        id: String,
        source: String,
    },
    Update {
        boundaries: Vec<Boundary>,
        invalidated: Vec<String>,
        modules: Vec<Built>,
    },
    Restart {
        invalidated: Vec<String>,
        modules: Vec<Built>,
    },
}

/// Host to core.
#[derive(Debug, Serialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub(crate) enum ToCore<'a> {
    Fetch {
        request_id: u64,
        id: &'a str,
    },
    Compiled {
        request_id: u64,
        code: &'a str,
        inputs: &'a [ModuleId],
    },
    CompileFailed {
        request_id: u64,
        message: &'a str,
        inputs: &'a [ModuleId],
    },
    Accepts {
        id: &'a str,
        dependency: Option<&'a str>,
    },
    Applied {
        is_ok: bool,
        message: Option<&'a str>,
    },
    Invalidate {
        id: &'a str,
    },
    Broken,
}

/// A boundary as a page imports it.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PageBoundary {
    pub(crate) id: String,
    pub(crate) accepted_by: String,
    pub(crate) url: String,
}

/// Server to page, as server-sent events.
#[derive(Debug, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub(crate) enum ToPage {
    /// Sent on every connection: a changed instance is a server started again.
    Hello {
        instance: String,
        page: usize,
        entry: String,
    },
    Update {
        boundaries: Vec<PageBoundary>,
        invalidated: Vec<String>,
    },
    Restart {
        invalidated: Vec<String>,
        entry: String,
    },
    /// A public file changed: what shows it fetches it again. Nothing is answered.
    Public { path: String },
}

/// What a page reports.
#[derive(Debug, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub(crate) enum PageReport {
    Accepts {
        id: String,
        dependency: Option<String>,
    },
    Applied {
        is_ok: bool,
        message: Option<String>,
    },
    Invalidate {
        id: String,
    },
    Broken,
}

/// A report and the page it is about.
#[derive(Debug, Deserialize)]
pub(crate) struct PageMessage {
    pub(crate) page: usize,
    pub(crate) report: PageReport,
}
