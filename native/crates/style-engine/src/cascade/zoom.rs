//! `zoom`: an element and everything in it, larger or smaller. Every length is worked out as if there
//! were none, and scaled where the style is sent, so what is inherited is scaled once.

use std::borrow::Cow;

use crate::javascript::number::{format_number, js_round};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;

const PRECISION: f64 = 1000.0;
const PIXEL_UNIT: &str = "px";
/// A length in a nested value: its amount, and whether that is a share of a box.
const AMOUNT: &str = "amount";
const IS_SHARE: &str = "isShare";
/// What a shadow is made of.
const SHADOW_LENGTHS: [&str; 4] = ["x", "y", "blur", "spread"];
/// Texts a user reads, or names, in which `10px` is no length.
const WORDS: [&str; 4] = [
    wire::CONTENT,
    wire::FONT_FAMILY,
    wire::FONT_FILE,
    wire::HYPHENATE_CHARACTER,
];

const LENGTHS: &[&str] = &[
    wire::WIDTH,
    wire::HEIGHT,
    wire::MIN_WIDTH,
    wire::MIN_HEIGHT,
    wire::MAX_WIDTH,
    wire::MAX_HEIGHT,
    wire::FLEX_BASIS,
    wire::ROW_GAP,
    wire::COLUMN_GAP,
    wire::PADDING_TOP,
    wire::PADDING_RIGHT,
    wire::PADDING_BOTTOM,
    wire::PADDING_LEFT,
    wire::MARGIN_TOP,
    wire::MARGIN_RIGHT,
    wire::MARGIN_BOTTOM,
    wire::MARGIN_LEFT,
    wire::CONTAIN_INTRINSIC_WIDTH,
    wire::CONTAIN_INTRINSIC_HEIGHT,
    wire::BORDER_SPACING_X,
    wire::BORDER_SPACING_Y,
    wire::COLUMN_WIDTH,
    wire::COLUMN_HEIGHT,
    wire::COLUMN_RULE_WIDTH,
    wire::ROW_RULE_WIDTH,
    wire::TOP,
    wire::RIGHT,
    wire::BOTTOM,
    wire::LEFT,
    wire::BORDER_WIDTH,
    wire::BORDER_TOP_WIDTH,
    wire::BORDER_RIGHT_WIDTH,
    wire::BORDER_BOTTOM_WIDTH,
    wire::BORDER_LEFT_WIDTH,
    wire::BORDER_RADIUS,
    wire::BORDER_TOP_LEFT_RADIUS,
    wire::BORDER_TOP_RIGHT_RADIUS,
    wire::BORDER_BOTTOM_RIGHT_RADIUS,
    wire::BORDER_BOTTOM_LEFT_RADIUS,
    wire::OUTLINE_WIDTH,
    wire::OUTLINE_OFFSET,
    wire::PERSPECTIVE,
    wire::FONT_SIZE,
    wire::LETTER_SPACING,
    wire::LINE_HEIGHT,
    wire::WORD_SPACING,
    wire::TEXT_INDENT,
    wire::TEXT_DECORATION_THICKNESS,
    wire::TEXT_UNDERLINE_OFFSET,
    wire::TEXT_STROKE_WIDTH,
    wire::SCROLL_MARGIN_TOP,
    wire::SCROLL_MARGIN_RIGHT,
    wire::SCROLL_MARGIN_BOTTOM,
    wire::SCROLL_MARGIN_LEFT,
    wire::SCROLL_PADDING_TOP,
    wire::SCROLL_PADDING_RIGHT,
    wire::SCROLL_PADDING_BOTTOM,
    wire::SCROLL_PADDING_LEFT,
];

fn scaled(number: f64, zoom: f64) -> f64 {
    js_round(number * zoom * PRECISION) / PRECISION
}

// Where the number that ends at `end` starts
fn number_start(text: &str, end: usize) -> usize {
    text.get(..end)
        .unwrap_or_default()
        .rfind(|character: char| !character.is_ascii_digit() && !matches!(character, '.' | '-'))
        .map_or(0, |before| before + 1)
}

fn scaled_text(text: &str, zoom: f64) -> String {
    let mut out = String::with_capacity(text.len());
    let mut copied = 0;
    for (end, _) in text.match_indices(PIXEL_UNIT) {
        let start = number_start(text, end).max(copied);
        let number = text
            .get(start..end)
            .and_then(|part| part.parse::<f64>().ok());
        if let Some(number) = number {
            out.push_str(text.get(copied..start).unwrap_or_default());
            out.push_str(&format_number(scaled(number, zoom)));
            copied = end;
        }
    }

    out + text.get(copied..).unwrap_or_default()
}

fn zoomed_value(key: &str, value: &WireValue, zoom: f64) -> WireValue {
    let is_shadow = key == wire::BOX_SHADOW || key == wire::TEXT_SHADOW;
    match value {
        WireValue::Number(number) if LENGTHS.contains(&key) => {
            WireValue::Number(scaled(*number, zoom))
        }
        WireValue::Text(text) if !WORDS.contains(&key) => WireValue::Text(scaled_text(text, zoom)),
        WireValue::List(words) => {
            WireValue::List(words.iter().map(|word| scaled_text(word, zoom)).collect())
        }
        WireValue::Array(items) => WireValue::Array(
            items
                .iter()
                .map(|item| match item {
                    WireValue::Object(layer) if is_shadow => {
                        WireValue::Object(zoomed_numbers(layer, &SHADOW_LENGTHS, zoom))
                    }
                    other => zoomed_value(key, other, zoom),
                })
                .collect(),
        ),
        WireValue::Object(length) if length.get(IS_SHARE) == Some(&WireValue::Bool(false)) => {
            WireValue::Object(zoomed_numbers(length, &[AMOUNT], zoom))
        }
        WireValue::Object(inner) => WireValue::Object(zoomed(inner, zoom)),
        other => other.clone(),
    }
}

fn zoomed_numbers(whole: &JsObject, lengths: &[&str], zoom: f64) -> JsObject {
    let mut out = JsObject::new();
    for (key, value) in whole.iter() {
        let value = match value {
            WireValue::Number(number) if lengths.contains(&key.as_ref()) => {
                WireValue::Number(scaled(*number, zoom))
            }
            other => other.clone(),
        };
        out.insert(key.to_string(), value);
    }

    out
}

fn zoomed(style: &JsObject, zoom: f64) -> JsObject {
    let mut out = JsObject::new();
    for (key, value) in style.iter() {
        out.insert(key.to_string(), zoomed_value(key, value, zoom));
    }

    out
}

/// The style as the host gets it: as it was worked out, or with every length `zoom` times as long.
pub(crate) fn sent(style: &JsObject, zoom: Option<f64>) -> Cow<'_, JsObject> {
    zoom.map_or(Cow::Borrowed(style), |zoom| Cow::Owned(zoomed(style, zoom)))
}

/// How many times larger an element is than it says, by its own `zoom` and those around it.
pub(crate) fn combined(own: Option<f64>, above: Option<f64>) -> Option<f64> {
    let whole = own.unwrap_or(1.0) * above.unwrap_or(1.0);
    let is_natural = (whole - 1.0).abs() < f64::EPSILON;
    (!is_natural).then_some(whole)
}
