//! Values that are read by the style above the element: `bolder`, `120%` of a font size,
//! `currentColor` as a text color, and `match-parent`.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::translate::single;
use crate::values::translate::text::fonts::{
    font_below, font_size_below, font_weight_below, FontAbove,
};
use crate::values::Translation;

const MATCH_PARENT: &str = "match-parent";
const CURRENT_COLOR: &str = "currentcolor";
const RIGHT_TO_LEFT: &str = "rtl";

fn word_of<'a>(above: Option<&'a JsObject>, key: &str) -> Option<&'a str> {
    match above?.get(key) {
        Some(WireValue::Text(word)) => Some(word),
        _ => None,
    }
}

// The parent's side as it is, its `start` and `end` by the parent's own direction.
fn parents_side(above: Option<&JsObject>, key: &'static str) -> Translation {
    let is_rtl = word_of(above, wire::DIRECTION) == Some(RIGHT_TO_LEFT);
    let side = match (word_of(above, key).unwrap_or("start"), is_rtl) {
        ("start", false) | ("end", true) => "left",
        ("start", true) | ("end", false) => "right",
        (side, _) => side,
    };
    single(key, WireValue::Text(side.to_owned()))
}

/// Translates a value that reads the style above, `None` for any other. `font_size` is the size of
/// the text above in px.
pub(crate) fn translate_below(
    property: &str,
    value: &str,
    above: Option<&JsObject>,
    font_size: f64,
) -> Option<Translation> {
    let weight = match above.and_then(|above| above.get(wire::FONT_WEIGHT)) {
        Some(WireValue::Number(weight)) => *weight,
        _ => FontAbove::default().weight,
    };
    let font = FontAbove {
        size: font_size,
        weight,
    };
    let word = js_trim(value).to_lowercase();
    match property {
        "font-size" => Some(font_size_below(value, font)),
        "font-weight" => Some(font_weight_below(value, font)),
        "font" => Some(font_below(value, font)),
        "color" if word == CURRENT_COLOR => {
            let color = above.and_then(|above| above.get(wire::COLOR));
            Some(single(
                wire::COLOR,
                color.cloned().unwrap_or(WireValue::Null),
            ))
        }
        "text-align" if word == MATCH_PARENT => Some(parents_side(above, wire::TEXT_ALIGN)),
        "text-align-last" if word == MATCH_PARENT => {
            Some(parents_side(above, wire::TEXT_ALIGN_LAST))
        }
        _ => None,
    }
}
