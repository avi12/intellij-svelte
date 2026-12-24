//! Values: the words of a declaration, the functions the engine works out, and the translation of a
//! property's value into the keys of the `style` attribute's object.

mod color;
mod evaluate;
pub mod keys;
pub(crate) mod motion;
pub(crate) mod properties;
pub mod read;
mod registry;
mod translate;
pub mod units;
mod value;

pub(crate) use color::{takes_color, text_of};
pub use color::{Palette, SystemColors};
pub(crate) use evaluate::refitted;
pub(crate) use evaluate::top_level_arguments;
pub use evaluate::{evaluate, evaluate_value, Context, Draws, Fit};
pub(crate) use properties::cannot_work;
pub(crate) use properties::limit_of;
pub(crate) use properties::vendor::standard_name;
pub use properties::{explain_declaration, property_of, unsupported_reason, Property};
pub use registry::{registry, PropertyEntry, PseudoClassEntry, PseudoElementEntry, Registry};
pub(crate) use translate::boxes::borders::overruled_by as overruled_in_box;
pub(crate) use translate::placement::anchors::{TRY_RULE, TRY_STYLE};
pub(crate) use translate::text::content as generated;
pub(crate) use translate::text::content::string_or_name;
pub(crate) use translate::text::fonts::width_of as font_width_percent;
pub(crate) use translate::text::lists;
pub(crate) use translate::text::relative::translate_below;
pub(crate) use translate::text::variants::{alternate_of, tagged as feature_tags, PALETTE_MIX};
pub(crate) use translate::text::words::color_number;
pub use value::{channels_of, parse_color, parse_length, split_value};

use crate::javascript::object::JsObject;

/// What a translator writes, or the reason the value is not one it reads.
pub type Translation = Result<JsObject, String>;
