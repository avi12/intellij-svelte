//! The property that stands for every other one.

use crate::javascript::object::JsObject;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::wide::{WideKeyword, WIDE_KEYWORDS};
use crate::values::properties::Property;
use crate::values::Translation;

use crate::values::properties::Translator::Function;

pub(crate) const ALL: &str = "all";

// It writes no key itself: the cascade gives the keyword to every other property.
fn all(value: &str) -> Translation {
    if WideKeyword::of_value(value).is_some() {
        return Ok(JsObject::new());
    }

    Err(format!(
        "\"{value}\" is not supported (supported: {})",
        WIDE_KEYWORDS.map(|(name, _)| name).join(", ")
    ))
}

pub(super) const ROWS: &[(&str, Property)] = &[(ALL, plain(&[], Function(all)))];

pub(super) const DOCS: &[DocRow] = &[(
    &[ALL],
    "initial, inherit, unset, revert, revert-layer, revert-rule",
    "sets every property of the element at once, but not its custom properties: `all: unset` takes a component's native look away",
)];
