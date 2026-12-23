//! Shadows: around or inside a box, and behind letters.

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::color::argb;
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::read::length;
use crate::values::translate::boxes::background::CURRENT_COLOR;
use crate::values::translate::shapes::object;
use crate::values::translate::single;
use crate::values::value::{parse_color, split_value};
use crate::values::Translation;

const MOST_BOX_LENGTHS: usize = 4;
const MOST_TEXT_LENGTHS: usize = 3;

/// One shadow as the host reads it: its lengths, its color (`null` is the element's own text
/// color) and whether it is inset.
fn shadow(item: &str, is_box: bool) -> Option<WireValue> {
    let mut lengths = Vec::new();
    let mut color: Option<WireValue> = None;
    let mut is_inset = false;
    for part in split_value(item) {
        let lower = part.to_lowercase();
        let is_inset_word = is_box && lower == "inset";
        let is_current_color = lower == CURRENT_COLOR && color.is_none();
        if let Some(pixels) = length(&lower) {
            lengths.push(pixels);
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
