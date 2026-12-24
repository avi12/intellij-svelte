//! What each `@position-try` rule an element falls back to would set on it.

use std::collections::HashMap;

use crate::cascade::surroundings::Surroundings;
use crate::cascade::variables::resolve_value;
use crate::cascade::Input;
use crate::javascript::object::{JsObject, WireValue};
use crate::stylesheet::Declaration;
use crate::values::keys::wire as keys;
use crate::values::property_of;
use crate::values::units::Units;
use crate::values::{TRY_RULE, TRY_STYLE};

/// The element whose fallbacks are completed.
pub(crate) struct Fallbacks<'a> {
    pub(crate) input: &'a Input<'a>,
    pub(crate) custom: &'a HashMap<String, String>,
    pub(crate) units: &'a Units,
}

impl Fallbacks<'_> {
    /// Writes what the named rules set in place of their names. An entry whose rule nothing
    /// defines does nothing, so it goes, and is named.
    pub(crate) fn complete(&self, wire: &mut JsObject, problems: &mut Vec<String>) {
        let Some(WireValue::Array(entries)) = wire.get(keys::POSITION_TRY) else {
            return;
        };

        let completed = entries
            .iter()
            .filter_map(|entry| self.completed(entry, problems))
            .collect();
        wire.insert(keys::POSITION_TRY, WireValue::Array(completed));
    }

    fn completed(&self, entry: &WireValue, problems: &mut Vec<String>) -> Option<WireValue> {
        let WireValue::Object(fallback) = entry else {
            return None;
        };
        let Some(WireValue::Text(name)) = fallback.get(TRY_RULE) else {
            return Some(entry.clone());
        };
        let Some(declarations) = self.input.rules.position_try(name) else {
            problems.push(format!(
                "position-try-fallbacks: {name} names no @position-try rule"
            ));
            return None;
        };

        let mut completed = fallback.clone();
        completed.remove(TRY_RULE);
        completed.insert(
            TRY_STYLE,
            WireValue::Object(self.style_of(name, declarations, problems)),
        );
        Some(WireValue::Object(completed))
    }

    // A key taken back out stays in as null: the host lays it over the element's own style
    fn style_of(
        &self,
        name: &str,
        declarations: &[Declaration],
        problems: &mut Vec<String>,
    ) -> JsObject {
        let surroundings = Surroundings::around(self.input);
        let mut style = JsObject::new();
        for Declaration {
            property, value, ..
        } in declarations
        {
            let context = surroundings.context(property, self.units, None);
            let translated = resolve_value(value, self.custom, &context)
                .and_then(|resolved| property_of(property)?.translate(&resolved).ok());
            match translated {
                Some(translation) => style.assign(&translation),
                None => problems.push(format!(
                    "@position-try {name} {{ {property}: {value} }} is not a value the engine reads"
                )),
            }
        }

        style
    }
}
