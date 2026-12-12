//! Selectors: what the tree can answer, parsed once per stylesheet and matched from the right.

mod list;
mod matching;
pub mod parts;
mod read;
mod selector;

pub use list::split_list;
pub(crate) use list::{collapse, remove_bare_globals};
pub use matching::matches_selector;
pub use read::{parse_selector, parse_selector_list};
pub(crate) use selector::SIMPLE_PSEUDOS;
pub use selector::{
    AttributeTest, Combinator, ComplexSelector, Compound, Group, Nth, SimplePseudo,
};
