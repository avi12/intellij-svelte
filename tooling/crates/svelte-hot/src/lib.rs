//! What serving Svelte needs from `hot-core`, shared by the `svelte-hot` server and the dev loop,
//! which fingerprints the same sources.

mod classes;
mod profile;

pub use classes::{finish_module, reachable_classes};
pub use profile::profile;
