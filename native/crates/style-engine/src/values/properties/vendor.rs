//! The names a browser gave properties before they were standard.

use crate::values::properties::{explain_declaration, property_of};

const PREFIX: &str = "-webkit-";

/// The standard name of a property written with a browser's prefix, when the engine reads the value under it:
/// `-webkit-mask-image` is `mask-image`. Any other name is given back.
pub(crate) fn standard_name(property: String, value: &str) -> String {
    let Some(plain) = property.strip_prefix(PREFIX) else {
        return property;
    };
    let is_itself_known = property_of(&property).is_some();
    let is_read = property_of(plain).is_some() && explain_declaration(plain, value).is_none();
    let is_kept = is_itself_known || !is_read;
    if is_kept {
        return property;
    }

    plain.to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn named(property: &str, value: &str) -> String {
        standard_name(property.to_owned(), value)
    }

    #[test]
    fn a_prefix_goes_where_the_value_is_read_without_it() {
        assert_eq!(named("-webkit-background-clip", "text"), "background-clip");
        assert_eq!(
            named("-webkit-mask-composite", "source-in"),
            "-webkit-mask-composite"
        );
        assert_eq!(
            named("-webkit-box-orient", "vertical"),
            "-webkit-box-orient"
        );
        assert_eq!(named("color", "red"), "color");
    }
}
