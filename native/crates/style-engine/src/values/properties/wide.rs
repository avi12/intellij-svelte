//! The CSS-wide keywords, which every property takes: `inherit`, `initial`, `unset`, `revert`,
//! `revert-layer` and `revert-rule`.

use std::sync::LazyLock;

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::properties::property_of;

/// A keyword every property takes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum WideKeyword {
    /// The parent's value.
    Inherit,
    /// The value CSS gives the property, without the component's native look.
    Initial,
    /// `inherit` for a property that inherits, `initial` for any other.
    Unset,
    /// What the component has with no stylesheet.
    Revert,
    /// What the layers below say.
    RevertLayer,
    /// What the other rules say.
    RevertRule,
}

pub(crate) const WIDE_KEYWORDS: [(&str, WideKeyword); 6] = [
    ("inherit", WideKeyword::Inherit),
    ("initial", WideKeyword::Initial),
    ("unset", WideKeyword::Unset),
    ("revert", WideKeyword::Revert),
    ("revert-layer", WideKeyword::RevertLayer),
    ("revert-rule", WideKeyword::RevertRule),
];

impl WideKeyword {
    /// The keyword a whole value is, `None` for any other value.
    pub(crate) fn of_value(value: &str) -> Option<Self> {
        let written = js_trim(value);
        WIDE_KEYWORDS
            .iter()
            .find(|(name, _)| written.eq_ignore_ascii_case(name))
            .map(|(_, keyword)| *keyword)
    }
}

// The properties a native component has a look of its own for: with no key it keeps that look, so
// `initial` writes the value CSS starts from. For every other property no key is the initial value.
const INITIALS: [(&str, &str); 13] = [
    ("background-color", "transparent"),
    ("border-width", "0"),
    ("border-top-width", "0"),
    ("border-right-width", "0"),
    ("border-bottom-width", "0"),
    ("border-left-width", "0"),
    ("border-radius", "0"),
    ("padding-top", "0"),
    ("padding-right", "0"),
    ("padding-bottom", "0"),
    ("padding-left", "0"),
    ("text-align", "start"),
    ("text-decoration", "none"),
];

static INITIAL_KEYS: LazyLock<JsObject> = LazyLock::new(|| {
    let mut keys = JsObject::new();
    for (property, value) in INITIALS {
        let translation = property_of(property).map(|definition| definition.translate(value));
        if let Some(Ok(written)) = translation {
            keys.assign(&written);
        }
    }

    keys
});

/// What `initial` writes into a style key, `None` when leaving the key out is the initial value.
pub(crate) fn initial_of(key: &str) -> Option<&'static WireValue> {
    INITIAL_KEYS
        .get(key)
        .filter(|value| **value != WireValue::Null)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_a_keyword_alone_in_any_case() {
        assert_eq!(
            WideKeyword::of_value(" INHERIT "),
            Some(WideKeyword::Inherit)
        );
        assert_eq!(
            WideKeyword::of_value("revert-layer"),
            Some(WideKeyword::RevertLayer)
        );
        assert_eq!(WideKeyword::of_value("inherit 1px"), None);
    }

    #[test]
    fn every_initial_value_is_one_its_property_reads() {
        for (property, value) in INITIALS {
            let is_read =
                property_of(property).is_some_and(|definition| definition.translate(value).is_ok());
            assert!(is_read, "{property}: {value}");
        }
    }
}
