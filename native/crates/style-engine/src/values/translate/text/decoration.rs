//! The lines drawn with a text: `text-decoration`.

use crate::values::keys::wire;
use crate::values::translate::{keyword, DECORATIONS};
use crate::values::value::split_value;
use crate::values::Translation;

/// `text-decoration`: its line, `none`, `underline` or `line-through`.
pub(crate) fn text_decoration(value: &str) -> Translation {
    let parts = split_value(value);
    keyword(
        DECORATIONS,
        wire::TEXT_DECORATION,
        parts.first().map_or("", String::as_str),
        false,
    )
}
