//! The corners of a box: how far each is cut (`border-radius`) and along what curve (`corner-shape`).

use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::{length_percentage, number, LengthPercentage};
use crate::values::translate::boxes::borders::{four, keyed};
use crate::values::translate::images::whole_call;
use crate::values::translate::shapes::point;
use crate::values::translate::single;
use crate::values::value::split_value;
use crate::values::Translation;

/// The radii of the single corners, clockwise from the top left.
pub(crate) const CORNER_RADII: [&str; 4] = [
    wire::BORDER_TOP_LEFT_RADIUS,
    wire::BORDER_TOP_RIGHT_RADIUS,
    wire::BORDER_BOTTOM_RIGHT_RADIUS,
    wire::BORDER_BOTTOM_LEFT_RADIUS,
];
const TOP_LEFT: &str = wire::CORNER_TOP_LEFT_SHAPE;
const TOP_RIGHT: &str = wire::CORNER_TOP_RIGHT_SHAPE;
const BOTTOM_RIGHT: &str = wire::CORNER_BOTTOM_RIGHT_SHAPE;
const BOTTOM_LEFT: &str = wire::CORNER_BOTTOM_LEFT_SHAPE;

/// The number of a square corner and, below zero, of a notch: no curve is this sharp.
const SHARPEST: f64 = 64.0;
const SHAPES: [(&str, f64); 6] = [
    ("round", 1.0),
    ("squircle", 2.0),
    ("square", SHARPEST),
    ("bevel", 0.0),
    ("scoop", -1.0),
    ("notch", -SHARPEST),
];

fn radius(word: &str) -> Option<LengthPercentage> {
    length_percentage(word).filter(|length| !length.is_negative())
}

fn radii(words: &[String]) -> Option<[LengthPercentage; 4]> {
    let found = words
        .iter()
        .map(|word| radius(word))
        .collect::<Option<Vec<_>>>()?;
    four(&found)
}

/// One to four radii, and after a `/` those of the other direction: each corner's `{x, y}`,
/// clockwise from the top left.
pub(crate) fn corner_radii(words: &[String]) -> Option<[WireValue; 4]> {
    let i_slash = words.iter().position(|word| word == "/");
    let (across, down) = match i_slash {
        Some(i_slash) => (
            radii(words.get(..i_slash)?)?,
            radii(words.get(i_slash + 1..)?)?,
        ),
        None => (radii(words)?, radii(words)?),
    };
    let mut pairs = across.into_iter().zip(down).map(|(x, y)| point(&[x, y]));
    Some([pairs.next()?, pairs.next()?, pairs.next()?, pairs.next()?])
}

/// The words of a value, a `/` outside parentheses one of its own: `10px/20px` is three.
pub(crate) fn words_and_slashes(value: &str) -> Vec<String> {
    let mut depth = 0_i32;
    let mut spaced = String::with_capacity(value.len());
    for character in value.chars() {
        match character {
            '(' => depth += 1,
            ')' => depth -= 1,
            _ => {}
        }

        let is_slash = character == '/' && depth == 0;
        if is_slash {
            spaced.push_str(" / ");
        } else {
            spaced.push(character);
        }
    }

    split_value(&spaced)
}

/// `border-radius`: one to four radii, in px or a share of the box, elliptical after a `/`.
pub(crate) fn border_radius(value: &str) -> Translation {
    let words = words_and_slashes(value);
    if let [only] = words.as_slice() {
        if let Some(pixels) = radius(only).and_then(|length| length.pixels()) {
            return single(wire::BORDER_RADIUS, WireValue::Number(pixels));
        }
    }

    let corners = corner_radii(&words).ok_or_else(|| {
        format!(
            "\"{value}\" is not one to four radii in px or %, or two such lists with a / between"
        )
    })?;
    Ok(keyed(CORNER_RADII.into_iter().zip(corners)))
}

fn one_radius(key: &'static str, value: &str) -> Translation {
    let words = split_value(value);
    let found = match words.as_slice() {
        [both] => radius(both).map(|length| [length.clone(), length]),
        [across, down] => radius(across).zip(radius(down)).map(|(x, y)| [x, y]),
        _ => None,
    };
    found.map_or_else(
        || Err(format!("\"{value}\" is not one or two radii in px or %")),
        |pair| single(key, point(&pair)),
    )
}

/// `border-top-left-radius` and `border-start-start-radius`.
pub(crate) fn top_left_radius(value: &str) -> Translation {
    one_radius(wire::BORDER_TOP_LEFT_RADIUS, value)
}

/// `border-top-right-radius` and `border-start-end-radius`.
pub(crate) fn top_right_radius(value: &str) -> Translation {
    one_radius(wire::BORDER_TOP_RIGHT_RADIUS, value)
}

/// `border-bottom-right-radius` and `border-end-end-radius`.
pub(crate) fn bottom_right_radius(value: &str) -> Translation {
    one_radius(wire::BORDER_BOTTOM_RIGHT_RADIUS, value)
}

/// `border-bottom-left-radius` and `border-end-start-radius`.
pub(crate) fn bottom_left_radius(value: &str) -> Translation {
    one_radius(wire::BORDER_BOTTOM_LEFT_RADIUS, value)
}

// The number of `superellipse()` a corner has.
fn curve(word: &str) -> Option<f64> {
    let lower = word.to_lowercase();
    if let Some((_, sharpness)) = SHAPES.iter().find(|(name, _)| *name == lower) {
        return Some(*sharpness);
    }

    let (_, inner) = whole_call(&lower).filter(|(name, _)| name == "superellipse")?;
    match inner.trim() {
        "infinity" => Some(SHARPEST),
        "-infinity" => Some(-SHARPEST),
        written => number(written).map(|sharpness| sharpness.clamp(-SHARPEST, SHARPEST)),
    }
}

fn shapes(value: &str) -> Result<Vec<f64>, String> {
    split_value(value)
        .iter()
        .map(|word| curve(word))
        .collect::<Option<Vec<_>>>()
        .ok_or_else(|| {
            let names: Vec<&str> = SHAPES.iter().map(|(name, _)| *name).collect();
            format!(
                "\"{value}\" is not {} or superellipse(<number>)",
                names.join(", ")
            )
        })
}

/// `corner-shape`: one to four shapes, clockwise from the top left.
pub(crate) fn corner_shape(value: &str) -> Translation {
    let found = shapes(value)?;
    let all = four(&found).ok_or_else(|| format!("\"{value}\" is not one to four shapes"))?;
    let keys = [TOP_LEFT, TOP_RIGHT, BOTTOM_RIGHT, BOTTOM_LEFT];
    Ok(keyed(keys.into_iter().zip(all.map(WireValue::Number))))
}

// One shape for both corners of an edge, or one for each; one for a single corner.
fn some_shapes(keys: &[&'static str], value: &str) -> Translation {
    let found = shapes(value)?;
    let is_too_long = found.len() > keys.len();
    let first = found
        .first()
        .copied()
        .filter(|_| !is_too_long)
        .ok_or_else(|| format!("\"{value}\" is not one shape for each corner"))?;
    let mut object = JsObject::new();
    for (i_key, key) in keys.iter().enumerate() {
        let sharpness = found.get(i_key).copied().unwrap_or(first);
        object.insert(*key, WireValue::Number(sharpness));
    }

    Ok(object)
}

macro_rules! corner_shapes {
    ($($(#[$doc:meta])* $name:ident = $($key:ident),+;)+) => {
        $(
            $(#[$doc])*
            pub(crate) fn $name(value: &str) -> Translation {
                some_shapes(&[$($key),+], value)
            }
        )+
    };
}

corner_shapes! {
    /// `corner-top-left-shape`.
    top_left_shape = TOP_LEFT;
    /// `corner-top-right-shape`.
    top_right_shape = TOP_RIGHT;
    /// `corner-bottom-right-shape`.
    bottom_right_shape = BOTTOM_RIGHT;
    /// `corner-bottom-left-shape`.
    bottom_left_shape = BOTTOM_LEFT;
    /// `corner-top-shape`: both corners of the top.
    top_shape = TOP_LEFT, TOP_RIGHT;
    /// `corner-right-shape`.
    right_shape = TOP_RIGHT, BOTTOM_RIGHT;
    /// `corner-bottom-shape`.
    bottom_shape = BOTTOM_LEFT, BOTTOM_RIGHT;
    /// `corner-left-shape`.
    left_shape = TOP_LEFT, BOTTOM_LEFT;
}
