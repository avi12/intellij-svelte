//! Selectors: what the tree can answer, parsed once per stylesheet and matched from the right.

mod forms;
mod impossible;
mod language;
mod matching;
mod namespaces;
mod nth;
pub mod parts;
mod pseudo;
mod read;
mod selector;

pub(crate) use forms::{CONTROLS, OPENABLE, RANGED, TYPED, VALIDATED};
pub use matching::matches_selector;
pub(crate) use matching::matches_within;
pub(crate) use namespaces::Namespaces;
pub use nth::Nth;
pub use pseudo::SimplePseudo;
pub(crate) use pseudo::SIMPLE_PSEUDOS;
pub(crate) use read::{before_global, read_selectors, scope_root_selector, SelectorContext};
pub use read::{parse_selector, parse_selector_list};
pub(crate) use selector::FilingKey;
pub use selector::{AttributeTest, Combinator, ComplexSelector, Compound, Group};
