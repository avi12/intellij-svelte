//! `filter` and `backdrop-filter`: what is done to the colors of a picture, function by function.

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::color::argb;
use crate::values::evaluate::{close_paren_of, top_level_arguments};
use crate::values::keys::wire;
use crate::values::read::{angle, length, number_or_percentage};
use crate::values::translate::boxes::background::{box_color, CURRENT_COLOR};
use crate::values::translate::shapes::tagged;
use crate::values::translate::single;
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";
const FILTERS: &str = "blur, brightness, contrast, drop-shadow, grayscale, hue-rotate, invert, opacity, saturate and sepia";
/// What the host's color matrices and blurs cannot do for `url(#...)`.
pub(crate) const NO_SVG_FILTERS: &str = "there is no document whose SVG filter url(#...) could name: write the filter functions (blur(), contrast(), drop-shadow() and the others)";

/// The functions of a value that is a run of them, their names in lower case.
pub(crate) fn calls(value: &str) -> Option<Vec<(String, Vec<&str>)>> {
    let mut found = Vec::new();
    let mut rest = js_trim(value);
    while !rest.is_empty() {
        let open = rest.find('(')?;
        let close = close_paren_of(rest, open);
        let name = js_trim(rest.get(..open)?).to_lowercase();
        let arguments = top_level_arguments(rest.get(open + 1..close)?);
        found.push((name, arguments));
        rest = js_trim(rest.get(close + 1..)?);
    }

    (!found.is_empty()).then_some(found)
}

fn drop_shadow(argument: &str) -> Option<WireValue> {
    let mut lengths = Vec::new();
    let mut color = None;
    for word in split_value(argument) {
        if let Some(pixels) = length(&word) {
            lengths.push(pixels);
        } else if color.is_none() {
            color = Some(box_color(&word)?);
        } else {
            return None;
        }
    }

    let (x, y, blur) = match lengths.as_slice() {
        [x, y] => (*x, *y, 0.0),
        [x, y, blur] if *blur >= 0.0 => (*x, *y, *blur),
        _ => return None,
    };
    let color = match color.filter(|color| color != CURRENT_COLOR) {
        Some(color) => WireValue::Number(f64::from(argb(&color)?)),
        None => WireValue::Null,
    };
    Some(tagged(
        "drop-shadow",
        vec![
            ("x", WireValue::Number(x)),
            ("y", WireValue::Number(y)),
            ("blur", WireValue::Number(blur)),
            ("color", color),
        ],
    ))
}

fn filter_step(name: &str, arguments: &[&str]) -> Option<WireValue> {
    let [argument] = arguments else {
        return None;
    };
    let is_empty = argument.is_empty();
    let amount = || {
        if is_empty {
            Some(1.0)
        } else {
            number_or_percentage(argument).filter(|amount| *amount >= 0.0)
        }
    };
    let (field, value) = match name {
        "blur" if is_empty => ("radius", 0.0),
        "blur" => ("radius", length(argument).filter(|radius| *radius >= 0.0)?),
        "hue-rotate" if is_empty => ("amount", 0.0),
        "hue-rotate" => ("amount", angle(argument)?),
        "brightness" | "contrast" | "saturate" => ("amount", amount()?),
        "grayscale" | "invert" | "opacity" | "sepia" => ("amount", amount()?.min(1.0)),
        "drop-shadow" => return drop_shadow(argument),
        _ => return None,
    };
    Some(tagged(name, vec![(field, WireValue::Number(value))]))
}

/// The functions of a `filter` in order, `None` when one is not read.
pub(crate) fn filter_steps(value: &str) -> Option<Vec<WireValue>> {
    calls(value)?
        .iter()
        .map(|(name, arguments)| filter_step(name, arguments))
        .collect()
}

fn filters(key: &'static str, value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_none = lower == NONE;
    if is_none {
        return single(key, WireValue::List(Vec::new()));
    }

    if lower.contains("url(") {
        return Err(format!("\"{value}\" cannot work here: {NO_SVG_FILTERS}"));
    }

    filter_steps(&lower).map_or_else(
        || Err(format!("\"{value}\" is not \"none\" or {FILTERS}")),
        |steps| single(key, WireValue::Array(steps)),
    )
}

/// `filter`: what is done to the element's picture.
pub(crate) fn filter(value: &str) -> Translation {
    filters(wire::FILTER, value)
}

/// `backdrop-filter`: what is done to what shows through the element.
pub(crate) fn backdrop_filter(value: &str) -> Translation {
    filters(wire::BACKDROP_FILTER, value)
}
