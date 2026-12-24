//! The values of a supported property that cannot work in an IDE, and why: the build warns about one
//! and goes on.

use crate::values::translate::layout::display::IMPOSSIBLE_DISPLAYS;
use crate::values::translate::layout::overflow::IMPOSSIBLE_OVERFLOWS;
use crate::values::value::split_value;

/// A property, the words of its value that cannot work, and why each cannot.
type ImpossibleValues = (&'static str, &'static [(&'static str, &'static str)]);

const IMPOSSIBLE_VALUES: &[ImpossibleValues] = &[
    ("display", &IMPOSSIBLE_DISPLAYS),
    ("overflow", &IMPOSSIBLE_OVERFLOWS),
    ("overflow-x", &IMPOSSIBLE_OVERFLOWS),
    ("overflow-y", &IMPOSSIBLE_OVERFLOWS),
    ("overflow-inline", &IMPOSSIBLE_OVERFLOWS),
    ("overflow-block", &IMPOSSIBLE_OVERFLOWS),
];

/// Why this value of the property cannot work here, if it cannot: any of its words may be why.
pub(crate) fn impossible_value(property: &str, value: &str) -> Option<&'static str> {
    let (_, words) = IMPOSSIBLE_VALUES
        .iter()
        .find(|(name, _)| *name == property)?;
    split_value(&value.to_lowercase()).iter().find_map(|word| {
        words
            .iter()
            .find(|(impossible, _)| impossible == word)
            .map(|(_, reason)| *reason)
    })
}
