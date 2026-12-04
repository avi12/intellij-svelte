//! Why a declaration does nothing.

use crate::values::evaluate::evaluate_value;
use crate::values::properties::property_of;

const UNSUPPORTED: [&str; 12] = [
    "position",
    "inset",
    "inset-inline",
    "inset-inline-start",
    "inset-inline-end",
    "inset-block",
    "inset-block-start",
    "inset-block-end",
    "top",
    "right",
    "bottom",
    "left",
];

/// Why a property does nothing: an offset there is nothing to apply to, or one the engine does not know.
pub fn unsupported_reason(property: &str) -> String {
    if UNSUPPORTED.contains(&property) {
        return format!(
            "the property \"{property}\" does nothing here: the layout has no positioned elements, so there is nothing to offset (use margin, padding or a flex panel)"
        );
    }

    format!(
        "the property \"{property}\" is not supported (the README lists the supported properties)"
    )
}

/// Why a declaration does nothing, read without an element: `None` when it may work.
pub fn explain_declaration(property: &str, value: &str) -> Option<String> {
    if property.starts_with("--") {
        return None;
    }

    let Some(definition) = property_of(property) else {
        return Some(unsupported_reason(property));
    };
    if value.contains("var(") {
        return None;
    }

    definition.translate(&evaluate_value(value, false)).err()
}
