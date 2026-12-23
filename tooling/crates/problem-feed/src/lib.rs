//! The problem feed of `dev`: every problem a run surfaces (a build error, a swap that did not
//! happen, held classes, a crash of the app's Node process, a failed hot update) is appended as one
//! JSON line, so that a coding agent reads what the IDE's balloons show without a screenshot.
//!
//! Each plugin has its own feed, `<plugin>/.intellij-svelte/dev/problems.jsonl`, and every line
//! also goes to the machine's, `~/.intellij-svelte/dev-problems.jsonl`, so one tail covers every
//! running `dev`. A problem that goes away is followed by a `recovered` line of the same key
//! (plugin, source, cause), so the last line of a key says whether it stands. Writers are the one
//! place each problem is raised: this crate is a sink beside the console and the balloon.

mod applied;
mod apps;
mod feed;
mod location;
mod query;
mod schema;
mod state;
mod status;
mod store;
mod time;

pub use applied::{
    read_applied, read_recent, records_folder, summarize_restart, summarize_update, Applied, Kind,
    RECORD_FILES,
};
pub use apps::{read_apps, App, AppState, APPS_FILE};
pub use feed::{Feed, Report};
pub use location::{error_code, locate, Location};
pub use query::{read, Answer, Query};
pub use schema::{Cause, Problem, Severity, Source, State};
pub use state::unresolved;
pub use status::{read_status, Activity, Status};
