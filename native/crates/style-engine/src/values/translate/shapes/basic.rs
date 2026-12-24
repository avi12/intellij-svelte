//! The shapes of CSS, and the properties that cut a box along one: `clip-path`, `border-shape` and
//! the older `clip`.

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::read::{length, string};
use crate::values::translate::boxes::corners::{corner_radii, words_and_slashes};
use crate::values::translate::images::whole_call;
use crate::values::translate::position::{from_end, position};
use crate::values::translate::shapes::{
    measure, measured, measured_size, object, path_data, point, shape_function, tagged, text,
    Entries,
};
use crate::values::translate::{single, AUTO};
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";
const ROUND: &str = "round";
const EVEN_ODD: &str = "evenodd";
const FILL_RULES: [&str; 2] = ["nonzero", EVEN_ODD];
const REACHES: [&str; 4] = [
    "closest-side",
    "farthest-side",
    "closest-corner",
    "farthest-corner",
];
const BOXES: [&str; 7] = [
    "border-box",
    "padding-box",
    "content-box",
    "margin-box",
    "fill-box",
    "stroke-box",
    "view-box",
];
const SHAPES: &str = "inset(), xywh(), rect(), circle(), ellipse(), polygon(), path() or shape()";
const SIDES: usize = 4;
/// Why a shape an SVG draws elsewhere cannot be named.
pub(crate) const NO_CLIP_ELEMENTS: &str = "there is no document whose <clipPath> url(#...) could name: write the outline as path(\"...\") or shape()";

// The words before `round`, and the corners after it.
fn rounded(words: &[String]) -> Option<(&[String], WireValue)> {
    let Some(i_round) = words.iter().position(|word| word == ROUND) else {
        return Some((words, WireValue::Null));
    };
    let corners = corner_radii(words.get(i_round + 1..)?)?;
    Some((
        words.get(..i_round)?,
        WireValue::Array(corners.into_iter().collect()),
    ))
}

// Every rectangle is written as how far each of its sides is inside the box.
fn inset_by([top, right, bottom, left]: [WireValue; SIDES], corners: WireValue) -> WireValue {
    tagged(
        "inset",
        vec![
            ("top", top),
            ("right", right),
            ("bottom", bottom),
            ("left", left),
            ("corners", corners),
        ],
    )
}

fn inset(inner: &str) -> Option<WireValue> {
    let words = words_and_slashes(inner);
    let (sides, corners) = rounded(&words)?;
    let sides = match sides {
        [all] => [all, all, all, all],
        [block, inline] => [block, inline, block, inline],
        [top, inline, bottom] => [top, inline, bottom, inline],
        [top, right, bottom, left] => [top, right, bottom, left],
        _ => return None,
    };
    let [top, right, bottom, left] = sides;
    let sides = [
        measured(top)?,
        measured(right)?,
        measured(bottom)?,
        measured(left)?,
    ];
    Some(inset_by(sides, corners))
}

fn xywh(inner: &str) -> Option<WireValue> {
    let words = words_and_slashes(inner);
    let (sides, corners) = rounded(&words)?;
    let [x, y, width, height] = sides else {
        return None;
    };
    measured_size(width)?;
    measured_size(height)?;
    let sides = [
        measured(y)?,
        measure(&from_end(&[x, width])?),
        measure(&from_end(&[y, height])?),
        measured(x)?,
    ];
    Some(inset_by(sides, corners))
}

// `rect(top right bottom left)`, each side measured from the top left corner.
fn rect(words: &[String]) -> Option<WireValue> {
    let (sides, corners) = rounded(words)?;
    let [top, right, bottom, left] = sides else {
        return None;
    };
    let is_auto = |word: &str| word == AUTO;
    let near = |word: &str| measured(if is_auto(word) { "0px" } else { word });
    let far = |word: &str| {
        if is_auto(word) {
            return measured("0px");
        }

        from_end(&[word]).map(|length| measure(&length))
    };
    Some(inset_by(
        [near(top)?, far(right)?, far(bottom)?, near(left)?],
        corners,
    ))
}

// How far a circle or an ellipse reaches: a length, or the name of what it reaches to.
fn reach(word: &str) -> Option<WireValue> {
    if REACHES.contains(&word) {
        return Some(text(word));
    }

    measured_size(word)
}

fn round_shape(kind: &str, inner: &str) -> Option<WireValue> {
    let words = split_value(inner);
    let i_at = words.iter().position(|word| word == "at");
    let (radii, place) = match i_at {
        Some(i_at) => (words.get(..i_at)?, position(words.get(i_at + 1..)?)?),
        None => (words.as_slice(), position(&["center".to_owned()])?),
    };
    let is_circle = kind == "circle";
    let expected = if is_circle { 1 } else { 2 };
    let is_well_formed = radii.is_empty() || radii.len() == expected;
    if !is_well_formed {
        return None;
    }

    let mut found = radii
        .iter()
        .map(|word| reach(word))
        .collect::<Option<Vec<_>>>()?;
    found.resize(expected, text("closest-side"));
    Some(tagged(
        kind,
        vec![
            ("radii", WireValue::Array(found)),
            ("center", point(&place)),
        ],
    ))
}

// A fill rule before the first comma, and what is after it.
fn fill_rule(inner: &str) -> (bool, &str) {
    let Some((first, rest)) = inner.split_once(',') else {
        return (false, inner);
    };
    let rule = js_trim(first);
    if FILL_RULES.contains(&rule) {
        return (rule == EVEN_ODD, rest);
    }

    (false, inner)
}

fn polygon(inner: &str) -> Option<WireValue> {
    let items = top_level_arguments(inner);
    let head = split_value(items.first()?);
    let mut is_even_odd = false;
    let mut corner = 0.0;
    let mut is_head = false;
    let mut words = head.iter();
    while let Some(word) = words.next() {
        let is_round = word == ROUND;
        if FILL_RULES.contains(&word.as_str()) {
            is_even_odd = word == EVEN_ODD;
            is_head = true;
        } else if is_round {
            corner = length(words.next()?).filter(|radius| *radius >= 0.0)?;
            is_head = true;
        } else if is_head {
            return None;
        } else {
            break;
        }
    }

    let points = items
        .iter()
        .skip(usize::from(is_head))
        .map(|item| {
            let words = split_value(item);
            let [x, y] = words.as_slice() else {
                return None;
            };
            Some(object(vec![("x", measured(x)?), ("y", measured(y)?)]))
        })
        .collect::<Option<Vec<_>>>()?;
    if points.is_empty() {
        return None;
    }

    Some(tagged(
        "polygon",
        vec![
            ("isEvenOdd", WireValue::Bool(is_even_odd)),
            ("round", WireValue::Number(corner)),
            ("points", WireValue::Array(points)),
        ],
    ))
}

fn path_of(is_even_odd: bool, commands: WireValue) -> WireValue {
    tagged(
        "path",
        vec![
            ("isEvenOdd", WireValue::Bool(is_even_odd)),
            ("commands", commands),
        ],
    )
}

fn path(inner: &str) -> Option<WireValue> {
    let (is_even_odd, data) = fill_rule(inner);
    let commands = path_data::draw(&string(js_trim(data))?)?.finish()?;
    Some(path_of(is_even_odd, commands))
}

fn shape(inner: &str) -> Option<WireValue> {
    let words = js_trim(inner);
    let rule = FILL_RULES
        .into_iter()
        .find_map(|rule| Some((rule, words.strip_prefix(rule)?)));
    let (is_even_odd, drawn) = rule.map_or((false, words), |(rule, rest)| (rule == EVEN_ODD, rest));
    let commands = shape_function::draw(js_trim(drawn))?.finish()?;
    Some(path_of(is_even_odd, commands))
}

/// A shape function as the host reads it, `None` when it is none or is not written well.
pub(crate) fn basic_shape(written: &str) -> Option<WireValue> {
    let (name, inner) = whole_call(js_trim(written))?;
    // The data of a path tells its commands apart by their case
    let is_path = name == "path";
    if is_path {
        return path(inner);
    }

    let lower = inner.to_lowercase();
    match name.as_str() {
        "inset" => inset(&lower),
        "xywh" => xywh(&lower),
        "rect" => rect(&words_and_slashes(&lower)),
        "circle" | "ellipse" => round_shape(&name, &lower),
        "polygon" => polygon(&lower),
        "shape" => shape(&lower),
        _ => None,
    }
}

// A shape, a box, or a shape in a box; `None` when it is neither.
pub(crate) fn shape_in_box(words: &[String], boxes: &[&str]) -> Option<WireValue> {
    let mut entries: Entries = Vec::new();
    for word in words {
        let lower = word.to_lowercase();
        let entry = if boxes.contains(&lower.as_str()) {
            ("box", WireValue::Text(lower))
        } else {
            ("shape", basic_shape(word)?)
        };
        let is_repeated = entries.iter().any(|(name, _)| *name == entry.0);
        if is_repeated {
            return None;
        }

        entries.push(entry);
    }

    (!entries.is_empty()).then(|| object(entries))
}

/// `clip-path`: the outline the element is cut along.
pub(crate) fn clip_path(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(NONE) {
        return single(wire::CLIP_PATH, WireValue::Null);
    }

    if value.to_lowercase().contains("url(") {
        return Err(format!("\"{value}\" cannot work here: {NO_CLIP_ELEMENTS}"));
    }

    shape_in_box(&split_value(value), &BOXES).map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not \"none\", a box ({}) or {SHAPES}",
                BOXES.join(", ")
            ))
        },
        |found| single(wire::CLIP_PATH, found),
    )
}

/// `border-shape`: the outline the border follows, or the two it fills the space between.
pub(crate) fn border_shape(value: &str) -> Translation {
    const BORDER_BOXES: [&str; 8] = [
        "half-border-box",
        "border-box",
        "padding-box",
        "content-box",
        "margin-box",
        "fill-box",
        "stroke-box",
        "view-box",
    ];
    if js_trim(value).eq_ignore_ascii_case(NONE) {
        return single(wire::BORDER_SHAPE, WireValue::Null);
    }

    let words = split_value(value);
    let is_shape = |word: &String| whole_call(word).is_some();
    // The second shape starts a list of its own
    let i_second = words
        .iter()
        .enumerate()
        .filter(|(_, word)| is_shape(word))
        .map(|(i_word, _)| i_word)
        .nth(1);
    let (outer, inner) = words
        .split_at_checked(i_second.unwrap_or(words.len()))
        .unwrap_or((&words, &[]));
    let read = |part: &[String]| shape_in_box(part, &BORDER_BOXES);
    let shapes = if inner.is_empty() {
        read(outer).map(|only| vec![only])
    } else {
        read(outer)
            .zip(read(inner))
            .map(|(outer, inner)| vec![outer, inner])
    };
    shapes.map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not \"none\" or one or two of {SHAPES}"
            ))
        },
        |shapes| single(wire::BORDER_SHAPE, WireValue::Array(shapes)),
    )
}

/// `clip`: what `clip-path: rect()` does, for a positioned element alone.
pub(crate) fn clip(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_whole = lower == AUTO;
    if is_whole {
        return single(wire::CLIP, WireValue::Null);
    }

    let found = whole_call(&lower)
        .filter(|(name, _)| name == "rect")
        .and_then(|(_, inner)| rect(&split_value(&inner.replace(',', " "))));
    found.map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not \"auto\" or rect(<top>, <right>, <bottom>, <left>)"
            ))
        },
        |shape| single(wire::CLIP, object(vec![("shape", shape)])),
    )
}
