//! `ident()`: a name put together from words, strings and whole numbers.

use crate::values::read::{escaped, ident, integer, string};
use crate::values::value::split_value;

/// The name the parts between the parentheses make, written so that it is read as one name.
pub(crate) fn joined(inner: &str) -> Option<String> {
    let parts = split_value(inner);
    let mut name = String::new();
    for part in &parts {
        let is_number = integer(part).is_some();
        if is_number {
            name.push_str(part);
            continue;
        }

        // `--` alone is a name too: the start of a dashed one.
        let is_dashes = part == "--";
        let text = if is_dashes {
            part.clone()
        } else {
            string(part).or_else(|| ident(part))?
        };
        name.push_str(&text);
    }

    (!name.is_empty()).then(|| escaped(&name))
}
