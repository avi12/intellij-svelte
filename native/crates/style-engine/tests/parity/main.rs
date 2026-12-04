//! The engine answers what the TypeScript engine answered, as `scripts/style-engine` recorded it.

#![expect(
    clippy::unwrap_used,
    reason = "a malformed fixture should fail the test"
)]

mod cascade;
mod language;
mod sheets;
mod styler;
mod support;
