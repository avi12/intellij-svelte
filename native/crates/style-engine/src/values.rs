//! Values: the words of a declaration, the functions the engine works out, and the translation of a
//! property's value into the keys of the `style` attribute's object.

mod evaluate;
pub mod keys;
pub(crate) mod motion;
mod properties;
mod translate;
mod value;

pub use evaluate::evaluate_value;
pub(crate) use evaluate::{close_paren_of, top_level_arguments};
pub use properties::{explain_declaration, property_of, unsupported_reason, Property};
pub(crate) use properties::{is_engine_key, is_inherited_key};
pub use value::{parse_color, parse_length, split_value};

use crate::js::object::JsObject;

/// What a translator writes, or the reason the value is not one it reads.
pub type Translation = Result<JsObject, String>;
