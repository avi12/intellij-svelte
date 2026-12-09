//! What serving Svelte needs from the core. The conditions are those of `tooling/PROTOCOL.md`.

use hot_core::Profile;

const CONDITIONS: [&str; 6] = [
    "development",
    "browser",
    "svelte",
    "module",
    "import",
    "default",
];
const MAIN_FIELDS: [&str; 4] = ["svelte", "browser", "module", "main"];
const ALIAS_FIELDS: [&str; 1] = ["browser"];
/// Rune modules, which end like scripts.
const COMPILED_SUFFIXES: [&str; 2] = [".svelte.ts", ".svelte.js"];
const ENV_PREFIX: &str = "VITE_";
const MODE: &str = "development";

/// The profile of a Svelte project.
pub fn profile() -> Profile {
    let owned = |values: &[&str]| values.iter().map(ToString::to_string).collect();
    Profile {
        conditions: owned(&CONDITIONS),
        main_fields: owned(&MAIN_FIELDS),
        alias_fields: owned(&ALIAS_FIELDS),
        kept: Vec::new(),
        compiled_suffixes: owned(&COMPILED_SUFFIXES),
        env_prefix: ENV_PREFIX.to_owned(),
        mode: MODE.to_owned(),
        // The runtime imports them natively
        is_serving_dependencies: false,
    }
}
