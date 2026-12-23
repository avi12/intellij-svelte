//! Values: the words of a declaration, the functions the engine works out, and the translation of a
//! property's value into the keys of the `style` attribute's object.

mod color;
mod evaluate;
pub mod keys;
pub(crate) mod motion;
pub(crate) mod properties;
mod registry;
mod translate;
pub mod units;
mod value;

pub use evaluate::evaluate_value;
pub(crate) use evaluate::top_level_arguments;
pub(crate) use properties::cannot_work;
pub(crate) use properties::limit_of;
pub use properties::{explain_declaration, property_of, unsupported_reason, Property};
pub use registry::{registry, PropertyEntry, PseudoClassEntry, PseudoElementEntry, Registry};
pub(crate) use translate::border_sides::{SIDE_COLORS, SIDE_WIDTHS};
pub(crate) use translate::text::content::expand_attribute;
pub(crate) use value::channels_of;
pub use value::{parse_color, parse_length, split_value};

use crate::javascript::object::JsObject;

/// What a translator writes, or the reason the value is not one it reads.
pub type Translation = Result<JsObject, String>;
