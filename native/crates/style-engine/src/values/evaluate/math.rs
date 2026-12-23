//! The math functions of CSS: a calculation is read into a tree, worked out as far as it is known,
//! and written back as the number it is, or as the calculation of percentages that is left.

mod composed;
pub(crate) mod function;
pub(crate) mod kind;
pub(crate) mod node;
mod parse;
mod write;

pub(crate) use parse::{is_math, read_calculation, read_call, Asks, Names, Scope};
pub(crate) use write::text_of;
pub use write::Fit;
