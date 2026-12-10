//! The build steps of intellij-svelte, with output identical to the TypeScript they replaced: each
//! module offers typed functions and JSON-in, JSON-out entry functions that a Node addon can call
//! for `src/toolchain`.

pub mod bridge;
pub mod descriptor;
pub mod environment;
pub mod error;
pub mod extensions;
pub mod grammar;
mod hex;
pub mod host_project;
pub mod i18n;
mod javascript;
pub use environment::gradle_java_home;
pub use javascript::collate::locale_compare;
pub use javascript::value::quoted;
pub mod manifest;
pub mod metadata;
pub mod prepare_key;
