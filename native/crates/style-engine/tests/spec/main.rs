//! What the CSS of a plugin means, case by case: the specification of the engine.

#![expect(
    clippy::unwrap_used,
    reason = "a helper of a test fails the test as the test would"
)]

mod backgrounds;
mod borders;
mod cascade;
mod colors;
mod containers;
mod counters;
mod effects;
mod functions;
mod interaction;
mod layout;
mod media;
mod mirror;
mod motion;
mod nesting;
mod parts;
mod placement;
mod pseudo;
mod scoping;
mod selectors;
mod shapes;
mod substitution;
mod support;
mod text;
mod typography;
mod units;
mod values;
mod wide;
