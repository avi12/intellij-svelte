//! `transition` and `animation`: what moves, for how long and along which curve; the host runs it.

pub(crate) mod animation;
pub(crate) mod list;
pub(crate) mod movable;
pub(crate) mod path;
pub(crate) mod scroll;
pub(crate) mod timing;
pub(crate) mod transition;
pub(crate) mod trigger;

pub(crate) use scroll::range_name;

/// No transition, no animation, no fill.
const NONE: &str = "none";
