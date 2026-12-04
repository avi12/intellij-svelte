//! What the CSS of a plugin means, case by case: the specification of the engine.

#![expect(
    clippy::unwrap_used,
    reason = "a helper of a test fails the test as the test would"
)]

mod cascade;
mod containers;
mod media;
mod mirror;
mod motion;
mod parts;
mod scoping;
mod selectors;
mod support;
mod values;
