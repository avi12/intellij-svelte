//! `transform`, `translate`, `rotate`, `scale`, `transform-origin` and `filter`. The host reads each
//! step as its name and its numbers: px, `%` of the box, degrees or a factor.

use crate::javascript::number::{format_number, is_decimal, js_number, js_trim};
use crate::javascript::object::WireValue;
use crate::values::color::degrees;
use crate::values::evaluate::{close_paren_of, top_level_arguments};
use crate::values::keys::wire;
use crate::values::translate::background::{length_percent, position};
use crate::values::translate::single;
use crate::values::value::{parse_color, parse_length, split_value};
use crate::values::Translation;

const NONE: &str = "none";
const PERCENT: f64 = 100.0;
const MATRIX_NUMBERS: usize = 6;
const THREE_D: [&str; 6] = [
    "3d(",
    "perspective(",
    "rotatex(",
    "rotatey(",
    "translatez(",
    "scalez(",
];
const FILTERS: &str = "blur, brightness, contrast, drop-shadow, grayscale, hue-rotate, invert, opacity, saturate and sepia";

fn number(text: &str) -> Option<f64> {
    is_decimal(text, true).then(|| js_number(text))
}

// A factor: a number, or a percentage of 1.
fn factor(text: &str) -> Option<f64> {
    text.strip_suffix('%').map_or_else(
        || number(text),
        |share| number(share).map(|share| share / PERCENT),
    )
}

// A bare number is no angle, except zero.
fn angle(text: &str) -> Option<String> {
    let is_bare = is_decimal(text, true) && text != "0";
    if is_bare {
        return None;
    }

    degrees(text).map(format_number)
}

fn moved(name: &str, arguments: &[&str]) -> Option<String> {
    let (x, y) = match (name, arguments) {
        ("translate" | "translatex", [x]) => (length_percent(x)?, "0".to_owned()),
        ("translatey", [y]) => ("0".to_owned(), length_percent(y)?),
        ("translate", [x, y]) => (length_percent(x)?, length_percent(y)?),
        _ => return None,
    };
    Some(format!("translate {x} {y}"))
}

fn scaled(name: &str, arguments: &[&str]) -> Option<String> {
    let (x, y) = match (name, arguments) {
        ("scale", [both]) => (factor(both)?, factor(both)?),
        ("scale", [x, y]) => (factor(x)?, factor(y)?),
        ("scalex", [x]) => (factor(x)?, 1.0),
        ("scaley", [y]) => (1.0, factor(y)?),
        _ => return None,
    };
    Some(format!("scale {} {}", format_number(x), format_number(y)))
}

fn skewed(name: &str, arguments: &[&str]) -> Option<String> {
    let zero = || "0".to_owned();
    let (x, y) = match (name, arguments) {
        ("skew" | "skewx", [x]) => (angle(x)?, zero()),
        ("skew", [x, y]) => (angle(x)?, angle(y)?),
        ("skewy", [y]) => (zero(), angle(y)?),
        _ => return None,
    };
    Some(format!("skew {x} {y}"))
}

// `name(a, b)` as `name x y`, with what a left out argument means.
fn step(name: &str, arguments: &[&str]) -> Option<String> {
    match (name, arguments) {
        ("rotate" | "rotatez", [turn]) => angle(turn).map(|turn| format!("rotate {turn}")),
        ("matrix", values) if values.len() == MATRIX_NUMBERS => {
            let numbers = values
                .iter()
                .map(|value| number(value).map(format_number))
                .collect::<Option<Vec<_>>>()?;
            Some(format!("matrix {}", numbers.join(" ")))
        }
        _ => moved(name, arguments)
            .or_else(|| scaled(name, arguments))
            .or_else(|| skewed(name, arguments)),
    }
}

// The functions of a value that is a run of them.
fn calls(value: &str) -> Option<Vec<(String, Vec<&str>)>> {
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

fn steps_of(value: &str, read: fn(&str, &[&str]) -> Option<String>) -> Option<Vec<String>> {
    calls(value)?
        .iter()
        .map(|(name, arguments)| read(name, arguments))
        .collect()
}

/// `transform`: the steps, the first applied last, as on the web.
pub(crate) fn transform(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_lower_3 = lower == NONE;
    if is_lower_3 {
        return single(wire::TRANSFORM, WireValue::List(Vec::new()));
    }

    let is_three_d = THREE_D.iter().any(|mark| lower.contains(mark));
    if is_three_d {
        return Err(format!(
            "\"{value}\": an IDE paints in two dimensions, so 3D steps cannot be shown"
        ));
    }

    steps_of(&lower, step).map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not \"none\" or translate(), scale(), rotate(), skew() and matrix()"
            ))
        },
        |steps| single(wire::TRANSFORM, WireValue::List(steps)),
    )
}

// One of the properties that is a single step of a transform.
fn individual(key: &'static str, name: &str, value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_lower_2 = lower == NONE;
    if is_lower_2 {
        return single(key, WireValue::List(Vec::new()));
    }

    let words = split_value(&lower);
    let arguments: Vec<&str> = words.iter().map(String::as_str).collect();
    step(name, &arguments).map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not a value of \"{name}\" in two dimensions"
            ))
        },
        |written| single(key, WireValue::List(vec![written])),
    )
}

/// `translate`: moves the element where it is painted.
pub(crate) fn translate(value: &str) -> Translation {
    individual(wire::TRANSLATE, "translate", value)
}

/// `rotate`: turns the element.
pub(crate) fn rotate(value: &str) -> Translation {
    individual(wire::ROTATE, "rotate", value)
}

/// `scale`: grows or shrinks the element.
pub(crate) fn scale(value: &str) -> Translation {
    individual(wire::SCALE, "scale", value)
}

/// `transform-origin`: the point the transform holds still.
pub(crate) fn transform_origin(value: &str) -> Translation {
    position(&split_value(&js_trim(value).to_lowercase())).map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not one or two of px, %, left, center, right, top and bottom"
            ))
        },
        |[x, y]| single(wire::TRANSFORM_ORIGIN, WireValue::Text(format!("{x} {y}"))),
    )
}

fn drop_shadow(argument: &str) -> Option<String> {
    let mut lengths = Vec::new();
    let mut color = None;
    for word in split_value(argument) {
        if let Some(length) = parse_length(&word) {
            lengths.push(length);
        } else if color.is_none() {
            color = Some(parse_color(&word)?);
        } else {
            return None;
        }
    }

    let (x, y, blur) = match lengths.as_slice() {
        [x, y] => (*x, *y, 0.0),
        [x, y, blur] if *blur >= 0.0 => (*x, *y, *blur),
        _ => return None,
    };
    let numbers = [x, y, blur].map(format_number).join(" ");
    let color = color.unwrap_or_else(|| "-".to_owned());
    Some(format!("drop-shadow {numbers} {color}"))
}

fn filter_step(name: &str, arguments: &[&str]) -> Option<String> {
    let [argument] = arguments else {
        return None;
    };
    let amount = || {
        if argument.is_empty() {
            Some(1.0)
        } else {
            factor(argument).filter(|amount| *amount >= 0.0)
        }
    };
    let value = match name {
        "blur" if argument.is_empty() => 0.0,
        "blur" => parse_length(argument).filter(|radius| *radius >= 0.0)?,
        "hue-rotate" => return angle(argument).map(|turn| format!("hue-rotate {turn}")),
        "brightness" | "contrast" | "saturate" => amount()?,
        "grayscale" | "invert" | "opacity" | "sepia" => amount()?.min(1.0),
        "drop-shadow" => return drop_shadow(argument),
        _ => return None,
    };
    Some(format!("{name} {}", format_number(value)))
}

/// `filter`: what is done to the element's picture, in order.
pub(crate) fn filter(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_lower = lower == NONE;
    if is_lower {
        return single(wire::FILTER, WireValue::List(Vec::new()));
    }

    steps_of(&lower, filter_step).map_or_else(
        || Err(format!("\"{value}\" is not \"none\" or {FILTERS}")),
        |steps| single(wire::FILTER, WireValue::List(steps)),
    )
}
