//! The engine answers what the TypeScript engine it replaced answered, as recorded in the frozen
//! fixtures.

#![expect(
    clippy::unwrap_used,
    reason = "a malformed fixture should fail the test"
)]

mod cascade;
mod language;
mod sheets;
mod styler;
mod support;
