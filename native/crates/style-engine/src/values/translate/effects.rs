//! Line height, opacity, text transforms and spacing, shadows and outlines.

use crate::javascript::number::{is_decimal, js_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::color::argb;
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::translate::shapes::object;
use crate::values::translate::{keyword, single};
use crate::values::value::{parse_color, parse_length, split_value};
use crate::values::Translation;

const PERCENT: f64 = 100.0;
const TRANSFORMS: &[&str] = &["none", "uppercase", "lowercase", "capitalize"];
const OUTLINE_STYLES: &[&str] = &["none", "solid", "dashed", "dotted"];
/// The width of `medium`, what an outline with a style and no width has on the web.
const MEDIUM_OUTLINE: f64 = 3.0;
const MOST_BOX_LENGTHS: usize = 4;
const MOST_TEXT_LENGTHS: usize = 3;
const MOST_OUTLINE_PARTS: usize = 3;

fn line_height_keys(pixels: Option<f64>, ratio: Option<f64>) -> JsObject {
    let number = |value: Option<f64>| value.map_or(WireValue::Null, WireValue::Number);
    let mut object = JsObject::new();
    object.insert(wire::LINE_HEIGHT, number(pixels));
    object.insert(wire::LINE_HEIGHT_RATIO, number(ratio));
    object
}

/// `line-height`: `normal`, a number or a percentage of the font size, or a length in px.
pub(crate) fn line_height(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let unreadable =
        || format!("\"{value}\" is not \"normal\", a number, a percentage or a length in px");
    let is_lower_normal_2 = lower == "normal";
    if is_lower_normal_2 {
        return Ok(line_height_keys(None, None));
    }

    if let Some(pixels) = parse_length(&lower).filter(|pixels| *pixels >= 0.0) {
        return Ok(line_height_keys(Some(pixels), None));
    }

    let (amount, scale) = lower
        .strip_suffix('%')
        .map_or((lower.as_str(), 1.0), |amount| (amount, PERCENT));
    let ratio = Some(amount)
        .filter(|amount| is_decimal(amount, true))
        .map(|amount| js_number(amount) / scale)
        .filter(|ratio| *ratio >= 0.0)
        .ok_or_else(unreadable)?;
    Ok(line_height_keys(None, Some(ratio)))
}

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

/// `text-transform`: the case the text is shown in.
pub(crate) fn text_transform(value: &str) -> Translation {
    keyword(TRANSFORMS, wire::TEXT_TRANSFORM, value, false)
}

/// `word-spacing`: `normal`, or a length in px that widens the spaces.
pub(crate) fn word_spacing(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_lower_normal = lower == "normal";
    let length = if is_lower_normal {
        Some(0.0)
    } else {
        parse_length(&lower)
    };
    match length {
        Some(length) if length >= 0.0 => single(wire::WORD_SPACING, WireValue::Number(length)),
        Some(_) => Err(format!(
            "\"{value}\" would narrow the spaces, which Swing cannot: only extra space is added"
        )),
        None => Err(format!("\"{value}\" is not \"normal\" or a length in px")),
    }
}

/// `text-indent`: a length in px before the line, which may be negative.
pub(crate) fn text_indent(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    parse_length(&lower).map_or_else(
        || Err(format!("\"{value}\" is not a length in px")),
        |length| single(wire::TEXT_INDENT, WireValue::Number(length)),
    )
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
