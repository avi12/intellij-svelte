//! Colours, fonts and borders: the translators that paint.

use crate::javascript::object::WireValue;
use crate::values::translate::single;
use crate::values::value::parse_color;
use crate::values::Translation;

/// A color, as `#rrggbb` or `#rrggbbaa`.
pub(crate) fn color(key: &'static str, value: &str) -> Translation {
    parse_color(value).map_or_else(
        || Err(format!("\"{value}\" is not a color (supported: hex, a color name, rgb(), hsl(), hwb(), lab(), lch(), oklab(), oklch(), color() and color-mix())")),
        |color| single(key, WireValue::Text(color)),
    )
}
