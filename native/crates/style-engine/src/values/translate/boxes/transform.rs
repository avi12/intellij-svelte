//! `transform`, `translate`, `rotate`, `scale` and what they are measured against. The host reads
//! each step as its name and its numbers: px, a share of the box, degrees or a factor.

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::read::{angle, length, number, number_or_percentage};
use crate::values::translate::boxes::filter::calls;
use crate::values::translate::position::position;
use crate::values::translate::shapes::{measure, measured, object, point, tagged};
use crate::values::translate::{keyword, single};
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";
const MATRIX_NUMBERS: usize = 6;
const MATRIX_3D_NUMBERS: usize = 16;
const FUNCTIONS: &str = "translate(), scale(), rotate(), skew(), matrix(), perspective() and their X, Y, Z and 3d forms";
const BOXES: &[&str] = &[
    "content-box",
    "border-box",
    "fill-box",
    "stroke-box",
    "view-box",
];
const STYLES: &[&str] = &["flat", "preserve-3d"];
const VISIBILITIES: &[&str] = &["visible", "hidden"];

fn numbers(kind: &str, fields: &[(&'static str, f64)]) -> WireValue {
    tagged(
        kind,
        fields
            .iter()
            .map(|(name, amount)| (*name, WireValue::Number(*amount)))
            .collect(),
    )
}

fn moved(name: &str, arguments: &[&str]) -> Option<WireValue> {
    let zero = || measured("0");
    let (x, y, depth) = match (name, arguments) {
        ("translate" | "translatex", [x]) => (measured(x)?, zero()?, 0.0),
        ("translatey", [y]) => (zero()?, measured(y)?, 0.0),
        ("translatez", [depth]) => (zero()?, zero()?, length(depth)?),
        ("translate", [x, y]) => (measured(x)?, measured(y)?, 0.0),
        ("translate3d", [x, y, depth]) => (measured(x)?, measured(y)?, length(depth)?),
        _ => return None,
    };
    let is_flat = depth == 0.0;
    if is_flat {
        return Some(tagged("translate", vec![("x", x), ("y", y)]));
    }

    Some(tagged(
        "translate3d",
        vec![("x", x), ("y", y), ("z", WireValue::Number(depth))],
    ))
}

fn scaled(name: &str, arguments: &[&str]) -> Option<WireValue> {
    let factor = |text: &&str| number_or_percentage(text);
    let (x, y, depth) = match (name, arguments) {
        ("scale", [both]) => (factor(both)?, factor(both)?, 1.0),
        ("scale", [x, y]) => (factor(x)?, factor(y)?, 1.0),
        ("scalex", [x]) => (factor(x)?, 1.0, 1.0),
        ("scaley", [y]) => (1.0, factor(y)?, 1.0),
        ("scalez", [depth]) => (1.0, 1.0, factor(depth)?),
        ("scale3d", [x, y, depth]) => (factor(x)?, factor(y)?, factor(depth)?),
        _ => return None,
    };
    let is_flat = (depth - 1.0).abs() < f64::EPSILON;
    if is_flat {
        return Some(numbers("scale", &[("x", x), ("y", y)]));
    }

    Some(numbers("scale3d", &[("x", x), ("y", y), ("z", depth)]))
}

fn skewed(name: &str, arguments: &[&str]) -> Option<WireValue> {
    let (x, y) = match (name, arguments) {
        ("skew" | "skewx", [x]) => (angle(x)?, 0.0),
        ("skew", [x, y]) => (angle(x)?, angle(y)?),
        ("skewy", [y]) => (0.0, angle(y)?),
        _ => return None,
    };
    Some(numbers("skew", &[("x", x), ("y", y)]))
}

fn turned(name: &str, arguments: &[&str]) -> Option<WireValue> {
    let (axis, turn) = match (name, arguments) {
        ("rotate" | "rotatez", [turn]) => ([0.0, 0.0, 1.0], angle(turn)?),
        ("rotatex", [turn]) => ([1.0, 0.0, 0.0], angle(turn)?),
        ("rotatey", [turn]) => ([0.0, 1.0, 0.0], angle(turn)?),
        ("rotate3d", [x, y, depth, turn]) => {
            ([number(x)?, number(y)?, number(depth)?], angle(turn)?)
        }
        _ => return None,
    };
    let [x, y, depth] = axis;
    let is_flat = x == 0.0 && y == 0.0 && depth > 0.0;
    if is_flat {
        return Some(numbers("rotate", &[("degrees", turn)]));
    }

    Some(numbers(
        "rotate3d",
        &[("x", x), ("y", y), ("z", depth), ("degrees", turn)],
    ))
}

fn matrix(name: &str, arguments: &[&str]) -> Option<WireValue> {
    let count = match name {
        "matrix" => MATRIX_NUMBERS,
        "matrix3d" => MATRIX_3D_NUMBERS,
        _ => return None,
    };
    let is_whole = arguments.len() == count;
    let values = arguments
        .iter()
        .map(|written| number(written).map(WireValue::Number))
        .collect::<Option<Vec<_>>>()?;
    is_whole.then(|| tagged(name, vec![("values", WireValue::Array(values))]))
}

// How far the eye is, `none` being as far as it gets.
fn eye(word: &str) -> Option<WireValue> {
    let is_far = word == NONE;
    if is_far {
        return Some(WireValue::Null);
    }

    // Closer than one px is the same as one px
    length(word)
        .filter(|distance| *distance >= 0.0)
        .map(|distance| WireValue::Number(distance.max(1.0)))
}

fn step(name: &str, arguments: &[&str]) -> Option<WireValue> {
    if let ("perspective", [distance]) = (name, arguments) {
        return Some(tagged("perspective", vec![("length", eye(distance)?)]));
    }

    moved(name, arguments)
        .or_else(|| scaled(name, arguments))
        .or_else(|| turned(name, arguments))
        .or_else(|| skewed(name, arguments))
        .or_else(|| matrix(name, arguments))
}

/// `transform`: the steps, the first applied last, as on the web.
pub(crate) fn transform(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_none = lower == NONE;
    if is_none {
        return single(wire::TRANSFORM, WireValue::List(Vec::new()));
    }

    let steps = calls(&lower).and_then(|found| {
        found
            .iter()
            .map(|(name, arguments)| step(name, arguments))
            .collect::<Option<Vec<_>>>()
    });
    steps.map_or_else(
        || Err(format!("\"{value}\" is not \"none\" or {FUNCTIONS}")),
        |steps| single(wire::TRANSFORM, WireValue::Array(steps)),
    )
}

// One of the properties that is a single step of a transform.
fn individual(
    key: &'static str,
    value: &str,
    read: impl Fn(&[&str]) -> Option<WireValue>,
) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_none = lower == NONE;
    if is_none {
        return single(key, WireValue::List(Vec::new()));
    }

    let words = split_value(&lower);
    let arguments: Vec<&str> = words.iter().map(String::as_str).collect();
    read(&arguments).map_or_else(
        || Err(format!("\"{value}\" is not a value of \"{key}\"")),
        |written| single(key, WireValue::Array(vec![written])),
    )
}

/// `translate`: moves the element where it is painted, one to three lengths.
pub(crate) fn translate(value: &str) -> Translation {
    individual(wire::TRANSLATE, value, |words| match words {
        [_, _, _] => moved("translate3d", words),
        _ => moved("translate", words),
    })
}

/// `rotate`: turns the element, in the plane or around the axis written beside the angle.
pub(crate) fn rotate(value: &str) -> Translation {
    individual(wire::ROTATE, value, |words| match words {
        [axis @ ("x" | "y" | "z"), turn] | [turn, axis @ ("x" | "y" | "z")] => {
            turned(&format!("rotate{axis}"), &[turn])
        }
        [turn, x, y, depth] if angle(turn).is_some() && *turn != "0" => {
            turned("rotate3d", &[x, y, depth, turn])
        }
        [_, _, _, _] => turned("rotate3d", words),
        _ => turned("rotate", words),
    })
}

/// `scale`: grows or shrinks the element, one to three factors.
pub(crate) fn scale(value: &str) -> Translation {
    individual(wire::SCALE, value, |words| match words {
        [_, _, _] => scaled("scale3d", words),
        _ => scaled("scale", words),
    })
}

/// `transform-origin`: the point the transform holds still, and how far before the plane it is.
pub(crate) fn transform_origin(value: &str) -> Translation {
    let words = split_value(&js_trim(value).to_lowercase());
    let unreadable = || {
        format!("\"{value}\" is not one or two of px, %, left, center, right, top and bottom, and a length for the third")
    };
    let depth = words.get(2).map(|word| length(word));
    let (flat, depth) = match depth {
        Some(Some(depth)) => (words.get(..2), depth),
        Some(None) => return Err(unreadable()),
        None => (Some(words.as_slice()), 0.0),
    };
    let [x, y] = flat.and_then(position).ok_or_else(unreadable)?;
    let is_flat = depth == 0.0;
    if is_flat {
        return single(wire::TRANSFORM_ORIGIN, point(&[x, y]));
    }

    single(
        wire::TRANSFORM_ORIGIN,
        object(vec![
            ("x", measure(&x)),
            ("y", measure(&y)),
            ("z", WireValue::Number(depth)),
        ]),
    )
}

/// `transform-box`: what the origin and the shares of a transform are measured against.
pub(crate) fn transform_box(value: &str) -> Translation {
    keyword(BOXES, wire::TRANSFORM_BOX, value, false)
}

/// `transform-style`: whether what is inside turns with the element in one space.
pub(crate) fn transform_style(value: &str) -> Translation {
    keyword(STYLES, wire::TRANSFORM_STYLE, value, false)
}

/// `backface-visibility`: whether the element shows when it is turned away.
pub(crate) fn backface_visibility(value: &str) -> Translation {
    keyword(VISIBILITIES, wire::BACKFACE_VISIBILITY, value, false)
}

/// `perspective`: how far the eye is from what is inside the element.
pub(crate) fn perspective(value: &str) -> Translation {
    eye(&js_trim(value).to_lowercase()).map_or_else(
        || Err(format!("\"{value}\" is not \"none\" or a length in px")),
        |distance| single(wire::PERSPECTIVE, distance),
    )
}

/// `perspective-origin`: where the eye looks at.
pub(crate) fn perspective_origin(value: &str) -> Translation {
    position(&split_value(&js_trim(value).to_lowercase())).map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not one or two of px, %, left, center, right, top and bottom"
            ))
        },
        |place| single(wire::PERSPECTIVE_ORIGIN, point(&place)),
    )
}
