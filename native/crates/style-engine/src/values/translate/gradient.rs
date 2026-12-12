//! A gradient as the host reads it: its kind, its geometry, whether it repeats, then each stop as
//! `color@position`, the position `-` when it is left to the host to space.

use crate::javascript::number::{format_number, is_decimal, js_trim};
use crate::values::color::degrees;
use crate::values::evaluate::top_level_arguments;
use crate::values::translate::background::{length_percent, position};
use crate::values::value::{parse_color, split_value};

const TURN: f64 = 360.0;
const PERCENT: f64 = 100.0;
const AUTO_POSITION: &str = "-";
const EXTENTS: [&str; 4] = [
    "closest-side",
    "closest-corner",
    "farthest-side",
    "farthest-corner",
];

// `to top right` is `to:1,-1`, the box's shape deciding the angle.
fn side(words: &[&str]) -> Option<String> {
    let (mut x, mut y) = (0_i8, 0_i8);
    for word in words {
        match *word {
            "left" if x == 0 => x = -1,
            "right" if x == 0 => x = 1,
            "top" if y == 0 => y = -1,
            "bottom" if y == 0 => y = 1,
            _ => return None,
        }
    }

    let is_empty = x == 0 && y == 0;
    (!is_empty).then(|| format!("to:{x},{y}"))
}

fn linear_head(first: &str) -> Option<String> {
    let words: Vec<&str> = first.split_ascii_whitespace().collect();
    match words.as_slice() {
        ["to", sides @ ..] => side(sides),
        [angle] if !is_decimal(angle, true) => degrees(angle).map(format_number),
        _ => None,
    }
}

// The words before `at`, and the position after it, the center when there is none.
fn at_position(words: &[String]) -> Option<(&[String], [String; 2])> {
    let Some(i_at) = words.iter().position(|word| word == "at") else {
        return Some((words, ["50%".to_owned(), "50%".to_owned()]));
    };
    let place = position(words.get(i_at + 1..)?)?;
    Some((words.get(..i_at)?, place))
}

// `circle closest-side at 10px 20%`
fn radial_head(first: &str) -> Option<String> {
    let words = split_value(first);
    let (shape_words, [x, y]) = at_position(&words)?;
    let mut shape = None;
    let mut extent = None;
    let mut radii = Vec::new();
    for word in shape_words {
        match word.as_str() {
            "circle" => shape = Some("circle"),
            "ellipse" => shape = Some("ellipse"),
            keyword if EXTENTS.contains(&keyword) => extent = Some(keyword.to_owned()),
            length => radii.push(length_percent(length)?),
        }
    }

    let is_unusable = words.is_empty() || radii.len() > 2;
    if is_unusable {
        return None;
    }

    let is_radii_len = radii.len() == 1;
    let shape = shape.unwrap_or(if is_radii_len { "circle" } else { "ellipse" });
    let extent = match radii.as_slice() {
        [] => extent.unwrap_or_else(|| "farthest-corner".to_owned()),
        written => format!("r:{}", written.join(",")),
    };
    Some(format!("{shape} {extent} {x} {y}"))
}

// `from 45deg at center`
fn conic_head(first: &str) -> Option<String> {
    let words = split_value(first);
    let (rest, [x, y]) = at_position(&words)?;
    let from = match rest {
        [] if !words.is_empty() => 0.0,
        [keyword, angle] if keyword == "from" => degrees(angle)?,
        _ => return None,
    };
    Some(format!("{} {x} {y}", format_number(from)))
}

// A stop's position: a length or a percentage; around a cone, an angle or a percentage.
fn stop_position(text: &str, is_conic: bool) -> Option<String> {
    let is_share = text.ends_with('%');
    let is_met = !is_conic || is_share;
    if is_met {
        return length_percent(text);
    }

    let angle = degrees(text)?;
    Some(format!("{}%", format_number(angle / TURN * PERCENT)))
}

fn stops(items: &[&str], is_conic: bool) -> Option<Vec<String>> {
    let mut found = Vec::new();
    for item in items {
        let words = split_value(item);
        let [color, positions @ ..] = words.as_slice() else {
            return None;
        };
        let color = parse_color(color)?;
        let is_positions_len = positions.len() > 2;
        if is_positions_len {
            return None;
        }

        if positions.is_empty() {
            found.push(format!("{color}@{AUTO_POSITION}"));
        }

        for written in positions {
            found.push(format!("{color}@{}", stop_position(written, is_conic)?));
        }
    }

    (found.len() >= 2).then_some(found)
}

/// The wire form of a `*-gradient()` written in lower case, `None` when it is not one the host
/// paints.
pub(crate) fn gradient(value: &str) -> Option<String> {
    let (name, rest) = js_trim(value).split_once('(')?;
    let body = rest.strip_suffix(')')?;
    let (name, repeats) = name
        .strip_prefix("repeating-")
        .map_or((name, 0), |plain| (plain, 1));
    let kind = name.strip_suffix("-gradient")?;
    let items = top_level_arguments(body);
    let first = items.first()?;
    let (head, default) = match kind {
        "linear" => (linear_head(first), "180"),
        "radial" => (radial_head(first), "ellipse farthest-corner 50% 50%"),
        "conic" => (conic_head(first), "0 50% 50%"),
        _ => return None,
    };
    let skipped = usize::from(head.is_some());
    let stops = stops(items.get(skipped..)?, kind == "conic")?;
    let head = head.unwrap_or_else(|| default.to_owned());
    Some(format!("{kind} {head} {repeats} {}", stops.join(" ")))
}
