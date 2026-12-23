//! Why a declaration does nothing.

use crate::cascade::has_substitution;
use crate::values::evaluate::evaluate_value;
use crate::values::properties::property_of;
use crate::values::properties::table::impossible;
use crate::values::properties::wide::WideKeyword;
use crate::values::translate::impossible_value;
use crate::values::units::{resolve_units, Units};

/// Whether no value could work, so a stylesheet that has it is warned about and still builds.
pub(crate) fn cannot_work(property: &str, value: &str) -> bool {
    impossible_value(property, value).is_some() || reason_of(property).is_some()
}

/// Why a property of web CSS cannot work on a native IDE surface, `None` for any other.
fn reason_of(property: &str) -> Option<&'static str> {
    impossible()
        .find(|(names, _)| names.contains(&property))
        .map(|(_, reason)| *reason)
}

/// Why a property does nothing: one that cannot work here, or one the engine does not know.
pub fn unsupported_reason(property: &str) -> String {
    if let Some(reason) = reason_of(property) {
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
    let is_read_later = has_substitution(value) || WideKeyword::of_value(value).is_some();
    if is_read_later {
        return None;
    }

    // Relative units are read at the default sizes; the message names the value as written.
    let fixed = resolve_units(value, &Units::default());
    definition.translate(&evaluate_value(&fixed, false)).err()?;
    definition.translate(&evaluate_value(value, false)).err()
}
