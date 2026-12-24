//! Why a declaration does nothing.

use std::sync::LazyLock;

use crate::cascade::has_substitution;
use crate::values::color::{takes_color, text_of, Palette, SystemColors};
use crate::values::evaluate::{evaluate_fitted, evaluate_value, Context};
use crate::values::properties::property_of;
use crate::values::properties::table::impossible;
use crate::values::properties::wide::WideKeyword;
use crate::values::translate::images::impossible_image;
use crate::values::translate::impossible_value;
use crate::values::units::{resolve_units, Units};

// The colors of the IDE's own themes, when no host has said what they are.
static UNTHEMED: LazyLock<SystemColors> = LazyLock::new(SystemColors::default);

/// Whether no value could work, so a stylesheet that has it is warned about and still builds.
pub(crate) fn cannot_work(property: &str, value: &str) -> bool {
    let is_hopeless_picture = property_of(property).is_some() && impossible_image(value).is_some();
    is_hopeless_picture
        || impossible_value(property, value).is_some()
        || reason_of(property).is_some()
        || is_moving_impossible(property, value)
}

// Whether a transition names a property that cannot work, which it is as true of then.
fn is_moving_impossible(property: &str, value: &str) -> bool {
    let is_transition = matches!(property, "transition" | "transition-property");
    is_transition
        && value
            .split([' ', ','])
            .any(|word| reason_of(&word.to_lowercase()).is_some())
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
    let units = Units::default();
    let context = Context {
        units: Some(&units),
        palette: takes_color(property).then_some(Palette {
            current: None,
            text: text_of(""),
            system: &UNTHEMED,
        }),
        ..Context::default()
    };
    let translate = |text: &str| definition.translate(&resolve_units(text, &units));
    evaluate_fitted(value, &context, translate).err()?;
    definition.translate(&evaluate_value(value, false)).err()
}
