//! Which style keys can move, and how two values of a custom property mix.

use crate::javascript::number::{format_number, js_round, js_trim};
use crate::javascript::object::WireValue;
use crate::stylesheet::Registered;
use crate::values::keys::{engine, wire};
use crate::values::properties::Property;
use crate::values::value::{channels_of, split_value};

const PERCENT_SUFFIX: &str = "Percent";
const ANIMATION_PREFIX: &str = "animation";
const TRANSITION_PREFIX: &str = "transition";
const MOTION_KEYS: [&str; 5] = [
    wire::KEYFRAMES,
    wire::TRANSITIONS,
    wire::STARTING_STYLE,
    wire::INTERPOLATE_SIZE,
    wire::OKLAB_COLORS,
];
const HALF: f64 = 0.5;
const PERCENT: f64 = 100.0;
const PRECISION: f64 = 10_000.0;
/// How far a value may be from the straight line and still count as on it: half of what is seen.
const TOLERANCE: f64 = 0.02;
const CHANNEL_TOLERANCE: f64 = 2.0;
const COLOR_TYPE: &str = "<color>";
const INTEGER_TYPE: &str = "<integer>";
const NUMERIC_TYPES: [&str; 7] = [
    "<length>",
    "<number>",
    "<percentage>",
    "<length-percentage>",
    "<angle>",
    "<time>",
    "<resolution>",
];
const LIST_MARKS: [char; 2] = ['+', '#'];

/// The functions whose colors mix in Oklab, not in sRGB as the older forms do.
const BEYOND_SRGB: [&str; 4] = ["lab(", "lch(", "color(", "color-mix("];

/// Whether a value holds a color that was not written in sRGB.
pub(crate) fn is_beyond_srgb(value: &str) -> bool {
    let lower = value.to_lowercase();
    BEYOND_SRGB.iter().any(|function| lower.contains(function))
}

/// Whether a key says how something moves: a part of `transition` or of `animation`.
pub(crate) fn is_timing_key(key: &str) -> bool {
    key.starts_with(ANIMATION_PREFIX) || key.starts_with(TRANSITION_PREFIX)
}

/// Whether the host can move a style key.
pub(crate) fn is_movable(key: &str) -> bool {
    let is_motion = MOTION_KEYS.contains(&key) || key.starts_with(ANIMATION_PREFIX);
    !is_motion && !engine::ALL.contains(&key)
}

/// Whether a key is the share a size may have in place of the px another key holds.
pub(crate) fn is_share_of(key: &str, others: &[&str]) -> bool {
    key.strip_suffix(PERCENT_SUFFIX)
        .is_some_and(|size| others.contains(&size))
}

/// The style keys of a property the host can move; a size and its share are one.
pub(crate) fn movable_keys(property: &Property) -> Vec<&'static str> {
    property
        .keys
        .iter()
        .copied()
        .filter(|key| is_movable(key) && !is_share_of(key, property.keys))
        .collect()
}

fn mixed(left: f64, right: f64, share: f64) -> f64 {
    left + (right - left) * share
}

// `calc()` and `color-mix()` of both, which the property that asks for it works out with the rest
// of its own value.
fn mix_one(syntax: &str, from: &str, to: &str, share: f64) -> Option<String> {
    let rest = format_number(js_round((1.0 - share) * PRECISION) / PRECISION);
    let share = js_round(share * PRECISION) / PRECISION;
    let is_color = syntax == COLOR_TYPE;
    if is_color {
        let is_wide = is_beyond_srgb(from) || is_beyond_srgb(to);
        let space = if is_wide { "oklab" } else { "srgb" };
        let percent = format_number(js_round(share * PERCENT * PERCENT) / PERCENT);
        return Some(format!("color-mix(in {space}, {from}, {to} {percent}%)"));
    }

    let sum = format!("{from} * {rest} + {to} * {}", format_number(share));
    let is_whole = syntax == INTEGER_TYPE;
    if is_whole {
        return Some(format!("round({sum}, 1)"));
    }

    NUMERIC_TYPES
        .contains(&syntax)
        .then(|| format!("calc({sum})"))
}

fn mix_all(syntax: &str, from: &str, to: &str, share: f64) -> Option<String> {
    let Some(item) = syntax.strip_suffix(LIST_MARKS) else {
        return mix_one(syntax, from, to, share);
    };
    let is_comma = syntax.ends_with('#');
    let items = |text: &str| -> Vec<String> {
        if is_comma {
            text.split(',')
                .map(|part| js_trim(part).to_owned())
                .collect()
        } else {
            split_value(text)
        }
    };
    let (starts, ends) = (items(from), items(to));
    let is_paired = starts.len() == ends.len();
    if !is_paired {
        return None;
    }

    let mixed = starts
        .iter()
        .zip(&ends)
        .map(|(start, end)| mix_one(item, start, end, share))
        .collect::<Option<Vec<_>>>()?;
    Some(mixed.join(if is_comma { ", " } else { " " }))
}

/// The value of a custom property on its way between two: what its `@property` type can mix is
/// mixed, any other one changes half way.
pub(crate) fn mix_custom(
    registered: Option<&Registered>,
    from: &str,
    to: &str,
    share: f64,
) -> String {
    let mixed = registered.and_then(|registered| {
        registered
            .syntax
            .split('|')
            .find_map(|syntax| mix_all(js_trim(syntax), from, to, share))
    });
    let is_nearer_start = share < HALF;
    let nearest = if is_nearer_start { from } else { to };
    mixed.unwrap_or_else(|| nearest.to_owned())
}

/// Whether a value the host shows is where a straight line from one to another is at that share.
pub(crate) fn is_on_line(from: &WireValue, found: &WireValue, to: &WireValue, share: f64) -> bool {
    match (from, found, to) {
        (WireValue::Number(from), WireValue::Number(found), WireValue::Number(to)) => {
            (mixed(*from, *to, share) - found).abs() <= TOLERANCE
        }
        (WireValue::Text(from), WireValue::Text(found), WireValue::Text(to)) => {
            let is_same = from == found && found == to;
            is_same || is_color_on_line(from, found, to, share)
        }
        (WireValue::Array(from), WireValue::Array(found), WireValue::Array(to)) => {
            let is_same_length = from.len() == found.len() && found.len() == to.len();
            is_same_length
                && from
                    .iter()
                    .zip(found)
                    .zip(to)
                    .all(|((from, found), to)| is_on_line(from, found, to, share))
        }
        (WireValue::Object(from), WireValue::Object(found), WireValue::Object(to)) => {
            let member = |object: &crate::javascript::object::JsObject, key: &str| {
                object.get(key).cloned().unwrap_or(WireValue::Null)
            };
            found
                .iter()
                .all(|(key, value)| is_on_line(&member(from, key), value, &member(to, key), share))
        }
        _ => from == found && found == to,
    }
}

fn is_color_on_line(from: &str, found: &str, to: &str, share: f64) -> bool {
    let channels = |text: &str| text.starts_with('#').then(|| channels_of(text)).flatten();
    let (Some(from), Some(found), Some(to)) = (channels(from), channels(found), channels(to))
    else {
        return false;
    };
    from.iter()
        .zip(found)
        .zip(to)
        .all(|((from, found), to)| (mixed(*from, to, share) - found).abs() <= CHANNEL_TOLERANCE)
}
