//! Colours.

use crate::javascript::object::WireValue;
use crate::values::translate::single;
use crate::values::value::parse_color;
use crate::values::Translation;

/// A color, as `#rrggbb` or `#rrggbbaa`.
pub(crate) fn color(key: &'static str, value: &str) -> Translation {
    parse_color(value).map_or_else(
        || Err(format!("\"{value}\" is not a color (supported: hex, a color name, currentcolor, a system color such as Canvas, light-dark(), color-mix(), contrast-color(), alpha(), rgb(), hsl(), hwb(), lab(), lch(), oklab(), oklch() and color())")),
        |color| single(key, WireValue::Text(color)),
    )
}
