//! The Node addon the build runs: the JSON entry functions of the `toolchain` and `theme-engine`
//! crates, for `src/toolchain`.
//!
//! It is built by cargo on the developer's machine and never ships in a plugin. Every argument is
//! read into the crate's own types, which reject what they do not know, and every answer is JSON
//! that TypeScript checks again.

#![expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript string reaches Rust only as an owned `String`"
)]

mod answer;
pub mod bridge;
pub mod descriptor;
pub mod environment;
pub mod extensions;
pub mod grammar;
pub mod host_project;
pub mod i18n;
pub mod manifest;
pub mod metadata;
pub mod prepare_key;
pub mod problems;
pub mod theme;

use napi_derive::napi;

/// The addon's version, which tells builds apart.
#[napi]
#[must_use]
pub fn addon_version() -> String {
    env!("CARGO_PKG_VERSION").to_owned()
}
