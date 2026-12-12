//! Why a declaration does nothing.

use crate::values::evaluate::evaluate_value;
use crate::values::properties::property_of;
use crate::values::translate::impossible_value;
use crate::values::units::{resolve_units, Units};

/// What web CSS has and a native IDE surface cannot do, with the reason.
const IMPOSSIBLE: [(&str, &str); 5] = [
    (
        "backdrop-filter",
        "Swing paints straight to the window, so what is behind an element cannot be read back and filtered",
    ),
    ("mix-blend-mode", "Swing only composites one picture over another, it has no blend modes"),
    ("perspective", "an IDE paints in two dimensions"),
    ("transform-style", "an IDE paints in two dimensions"),
    ("backface-visibility", "an IDE paints in two dimensions"),
];

/// Whether no value could work, so a stylesheet that has it is warned about and still builds.
pub(crate) fn cannot_work(property: &str, value: &str) -> bool {
    impossible_value(property, value).is_some()
        || IMPOSSIBLE.iter().any(|(name, _)| *name == property)
}

/// Why a property does nothing: one that cannot work here, or one the engine does not know.
pub fn unsupported_reason(property: &str) -> String {
    if let Some((_, reason)) = IMPOSSIBLE.iter().find(|(name, _)| *name == property) {
        return format!("the property \"{property}\" cannot work here: {reason}");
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

    // Relative units are read at the default sizes; the message names the value as written.
    let fixed = resolve_units(value, &Units::default());
    definition.translate(&evaluate_value(&fixed, false)).err()?;
    definition.translate(&evaluate_value(value, false)).err()
}
