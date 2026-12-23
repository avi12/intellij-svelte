//! Opacity, shadows and outlines.

use crate::javascript::number::{js_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::color::argb;
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::translate::shapes::object;
use crate::values::translate::{keyword, single};
use crate::values::value::{parse_color, parse_length, split_value};
use crate::values::Translation;

const PERCENT: f64 = 100.0;
const OUTLINE_STYLES: &[&str] = &["none", "solid", "dashed", "dotted"];
/// The width of `medium`, what an outline with a style and no width has on the web.
const MEDIUM_OUTLINE: f64 = 3.0;
const MOST_BOX_LENGTHS: usize = 4;
const MOST_TEXT_LENGTHS: usize = 3;
const MOST_OUTLINE_PARTS: usize = 3;

/// `opacity`: a number or a percentage, held between 0 and 1.
pub(crate) fn opacity(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let (amount, scale) = lower
        .strip_suffix('%')
        .map_or((lower.as_str(), 1.0), |amount| (amount, PERCENT));
    let share = js_number(amount) / scale;
    let is_unreadable = amount.is_empty() || !share.is_finite();
    if is_unreadable {
        return Err(format!("\"{value}\" is not a number or a percentage"));
    }

    single(wire::OPACITY, WireValue::Number(share.clamp(0.0, 1.0)))
}

/// One shadow as the host reads it: its lengths, its color (`null` is the element's own text
/// color) and whether it is inset.
fn shadow(item: &str, is_box: bool) -> Option<WireValue> {
    let mut lengths = Vec::new();
    let mut color: Option<WireValue> = None;
    let mut is_inset = false;
    for part in split_value(item) {
        let lower = part.to_lowercase();
        let is_inset_word = is_box && lower == "inset";
        let is_current_color = lower == "currentcolor" && color.is_none();
        if let Some(length) = parse_length(&lower) {
            lengths.push(length);
        } else if is_inset_word {
            is_inset = true;
        } else if is_current_color {
            color = Some(WireValue::Null);
        } else if color.is_none() {
            color = Some(WireValue::Number(f64::from(argb(&parse_color(&lower)?)?)));
        } else {
            return None;
        }
    }

    let most = if is_box {
        MOST_BOX_LENGTHS
    } else {
        MOST_TEXT_LENGTHS
    };
    let [x, y, rest @ ..] = lengths.as_slice() else {
        return None;
    };
    let blur = rest.first().copied().unwrap_or(0.0);
    let spread = rest.get(1).copied().unwrap_or(0.0);
    let is_malformed = lengths.len() > most || blur < 0.0;
    if is_malformed {
        return None;
    }

    Some(object(vec![
        ("x", WireValue::Number(*x)),
        ("y", WireValue::Number(*y)),
        ("blur", WireValue::Number(blur)),
        ("spread", WireValue::Number(spread)),
        ("color", color.unwrap_or(WireValue::Null)),
        ("isInset", WireValue::Bool(is_inset)),
    ]))
}

fn shadows(key: &'static str, value: &str, is_box: bool) -> Translation {
    let trimmed = js_trim(value);
    if trimmed.eq_ignore_ascii_case("none") {
        return single(key, WireValue::List(Vec::new()));
    }

    let form = if is_box {
        "[inset] <x> <y> [blur] [spread] [color]"
    } else {
        "<x> <y> [blur] [color]"
    };
    let list = top_level_arguments(trimmed)
        .into_iter()
        .map(|item| shadow(item, is_box))
        .collect::<Option<Vec<WireValue>>>()
        .ok_or_else(|| format!("\"{value}\" is not \"none\" or \"{form}\", comma separated"))?;
    single(key, WireValue::Array(list))
}

/// `box-shadow`: shadows around or inside the box.
pub(crate) fn box_shadow(value: &str) -> Translation {
    shadows(wire::BOX_SHADOW, value, true)
}

/// `text-shadow`: shadows behind the letters.
pub(crate) fn text_shadow(value: &str) -> Translation {
    shadows(wire::TEXT_SHADOW, value, false)
}

/// `outline-style`: how the outline's line is drawn.
pub(crate) fn outline_style(value: &str) -> Translation {
    keyword(OUTLINE_STYLES, wire::OUTLINE_STYLE, value, false)
}

/// `outline-offset`: the space between the box and its outline, which may be negative.
pub(crate) fn outline_offset(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    parse_length(&lower).map_or_else(
        || Err(format!("\"{value}\" is not a length in px")),
        |length| single(wire::OUTLINE_OFFSET, WireValue::Number(length)),
    )
}

/// `outline`: a width, a style and a color; what is left out takes its default.
pub(crate) fn outline(value: &str) -> Translation {
    let unreadable = || format!("\"{value}\" is not \"<width> <style> <color>\" or \"none\"");
    let parts = split_value(value);
    let is_malformed = parts.is_empty() || parts.len() > MOST_OUTLINE_PARTS;
    if is_malformed {
        return Err(unreadable());
    }

    let mut width = None;
    let mut style = None;
    let mut color = None;
    for part in &parts {
        let lower = part.to_lowercase();
        let is_colored = lower != "currentcolor";
        if let Some(name) = OUTLINE_STYLES.iter().find(|name| **name == lower) {
            style = Some(*name);
        } else if let Some(length) = parse_length(&lower).filter(|length| *length >= 0.0) {
            width = Some(length);
        } else if is_colored {
            color = Some(parse_color(&lower).ok_or_else(unreadable)?);
        }
    }

    let style = style.unwrap_or("solid");
    let is_style = style == "none";
    let width = if is_style {
        0.0
    } else {
        width.unwrap_or(MEDIUM_OUTLINE)
    };
    let mut object = JsObject::new();
    object.insert(wire::OUTLINE_WIDTH, WireValue::Number(width));
    object.insert(wire::OUTLINE_STYLE, WireValue::Text(style.to_owned()));
    object.insert(
        wire::OUTLINE_COLOR,
        color.map_or(WireValue::Null, WireValue::Text),
    );
    Ok(object)
}
