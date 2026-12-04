//! Values: the words of a declaration, the functions the engine works out, and the translation of a
//! property's value into the keys of the `style` attribute's object.

mod evaluate;
pub mod keys;
pub(crate) mod motion;
pub(crate) mod properties;
mod registry;
mod translate;
mod value;

pub use evaluate::evaluate_value;
pub use properties::{explain_declaration, property_of, unsupported_reason, Property};
pub use registry::{registry, PropertyEntry, PseudoClassEntry, PseudoElementEntry, Registry};
pub use value::{parse_color, parse_length, split_value};

use crate::javascript::object::JsObject;

/// What a translator writes, or the reason the value is not one it reads.
pub type Translation = Result<JsObject, String>;
