//! The build steps of intellij-svelte, with output identical to the TypeScript they replaced: each
//! module offers typed functions and JSON-in, JSON-out entry functions that a Node addon can call
//! for `src/toolchain`.

pub mod error;
pub mod extensions;
pub mod grammar;
pub mod i18n;
mod javascript;
pub mod manifest;
