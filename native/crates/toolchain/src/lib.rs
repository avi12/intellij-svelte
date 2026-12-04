//! The build steps of intellij-svelte, ported from TypeScript with output identical to it: each
//! module offers typed functions and JSON-in, JSON-out entry functions that a Node addon can call
//! in place of the TypeScript.

pub mod error;
pub mod extensions;
pub mod i18n;
mod javascript;
pub mod manifest;
