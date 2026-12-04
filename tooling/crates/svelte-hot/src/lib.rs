//! What serving Svelte needs from `hot-core`, shared by the `svelte-hot` server and the dev loop,
//! which fingerprints the same sources.

mod profile;

pub use profile::profile;
