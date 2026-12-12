//! A gradient as the host reads it: an object with its kind, its geometry, whether it repeats and
//! its stops, each color finished as a number and each position a length or a share.

use crate::javascript::number::{is_decimal, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::color::{argb, degrees};
use crate::values::evaluate::top_level_arguments;
use crate::values::translate::background::{length_percent, position};
use crate::values::value::{parse_color, split_value};

const TURN: f64 = 360.0;
const PERCENT: f64 = 100.0;
const DEFAULT_ANGLE: f64 = 180.0;
const FARTHEST_CORNER: &str = "farthest-corner";
const EXTENTS: [&str; 4] = [
    "closest-side",
    "closest-corner",
    "farthest-side",
    "farthest-corner",
];

type Entries = Vec<(&'static str, WireValue)>;

fn object(entries: Entries) -> WireValue {
    let mut found = JsObject::new();
    for (key, value) in entries {
        found.insert(key, value);
    }

    WireValue::Object(found)
}

/// A length in px or a share, from the text `length_percent` wrote: `{amount, isShare}`, a share
/// as a fraction of one.
pub(crate) fn measure(text: &str) -> Option<WireValue> {
    let (amount, is_share) = match text.strip_suffix('%') {
        Some(share) => (share.parse::<f64>().ok()? / PERCENT, true),
        None => (text.parse::<f64>().ok()?, false),
    };
    Some(object(vec![
        ("amount", WireValue::Number(amount)),
        ("isShare", WireValue::Bool(is_share)),
    ]))
}

fn point([x, y]: &[String; 2]) -> Option<WireValue> {
    Some(object(vec![("x", measure(x)?), ("y", measure(y)?)]))
}

// `to top right` is the corner (1, -1), the box's shape deciding the angle.
fn side(words: &[&str]) -> Option<[i8; 2]> {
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
    (!is_empty).then_some([x, y])
}

fn linear_entries(angle: f64, corner: Option<[i8; 2]>) -> Entries {
    let corner = corner.map_or(WireValue::Null, |sides| {
        WireValue::Array(
            sides
                .map(|toward| WireValue::Number(f64::from(toward)))
                .to_vec(),
        )
    });
    vec![("angle", WireValue::Number(angle)), ("corner", corner)]
}

fn linear_head(first: &str) -> Option<Entries> {
    let words: Vec<&str> = first.split_ascii_whitespace().collect();
    match words.as_slice() {
        ["to", sides @ ..] => Some(linear_entries(0.0, Some(side(sides)?))),
        [angle] if !is_decimal(angle, true) => Some(linear_entries(degrees(angle)?, None)),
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

fn radial_entries(shape: &str, extent: &str, radii: Vec<WireValue>, center: WireValue) -> Entries {
    vec![
        ("isCircle", WireValue::Bool(shape == "circle")),
        ("extent", WireValue::Text(extent.to_owned())),
        ("radii", WireValue::Array(radii)),
        ("center", center),
    ]
}

// `circle closest-side at 10px 20%`
fn radial_head(first: &str) -> Option<Entries> {
    let words = split_value(first);
    let (shape_words, place) = at_position(&words)?;
    let mut shape = None;
    let mut extent = None;
    let mut radii = Vec::new();
    for word in shape_words {
        match word.as_str() {
            "circle" => shape = Some("circle"),
            "ellipse" => shape = Some("ellipse"),
            keyword if EXTENTS.contains(&keyword) => extent = Some(keyword),
            length => radii.push(measure(&length_percent(length)?)?),
        }
    }

    let is_unusable = words.is_empty() || radii.len() > 2;
    if is_unusable {
        return None;
    }

    let is_single_radius = radii.len() == 1;
    let shape = shape.unwrap_or(if is_single_radius {
        "circle"
    } else {
        "ellipse"
    });
    // Written radii win over the extent, which is then left at its default.
    let extent = if radii.is_empty() {
        extent.unwrap_or(FARTHEST_CORNER)
    } else {
        FARTHEST_CORNER
    };
    Some(radial_entries(shape, extent, radii, point(&place)?))
}

// `from 45deg at center`
fn conic_head(first: &str) -> Option<Entries> {
    let words = split_value(first);
    let (rest, place) = at_position(&words)?;
    let from = match rest {
        [] if !words.is_empty() => 0.0,
        [keyword, angle] if keyword == "from" => degrees(angle)?,
        _ => return None,
    };
    Some(vec![
        ("from", WireValue::Number(from)),
        ("center", point(&place)?),
    ])
}

// A stop's position: a length or a percentage; around a cone, an angle or a percentage.
fn stop_position(text: &str, is_conic: bool) -> Option<String> {
    let is_share = text.ends_with('%');
    let is_met = !is_conic || is_share;
    if is_met {
        return length_percent(text);
    }

    let angle = degrees(text)?;
    Some(format!("{}%", angle / TURN * PERCENT))
}

fn stop(color: i32, position: Option<WireValue>) -> WireValue {
    object(vec![
        ("color", WireValue::Number(f64::from(color))),
        ("position", position.unwrap_or(WireValue::Null)),
    ])
}

fn stops(items: &[&str], is_conic: bool) -> Option<WireValue> {
    let mut found = Vec::new();
    for item in items {
        let words = split_value(item);
        let [color, positions @ ..] = words.as_slice() else {
            return None;
        };
        let color = argb(&parse_color(color)?)?;
        let is_positions_len = positions.len() > 2;
        if is_positions_len {
            return None;
        }

        if positions.is_empty() {
            found.push(stop(color, None));
        }

        for written in positions {
            found.push(stop(
                color,
                Some(measure(&stop_position(written, is_conic)?)?),
            ));
        }
    }

    (found.len() >= 2).then_some(WireValue::Array(found))
}

fn default_head(kind: &str) -> Option<Entries> {
    let center = || point(&["50%".to_owned(), "50%".to_owned()]);
    match kind {
        "linear" => Some(linear_entries(DEFAULT_ANGLE, None)),
        "radial" => Some(radial_entries(
            "ellipse",
            FARTHEST_CORNER,
            Vec::new(),
            center()?,
        )),
        "conic" => Some(vec![
            ("from", WireValue::Number(0.0)),
            ("center", center()?),
        ]),
        _ => None,
    }
}

/// The wire form of a `*-gradient()` written in lower case, `None` when it is not one the host
/// paints.
pub(crate) fn gradient(value: &str) -> Option<WireValue> {
    let (name, rest) = js_trim(value).split_once('(')?;
    let body = rest.strip_suffix(')')?;
    let (name, is_repeating) = name
        .strip_prefix("repeating-")
        .map_or((name, false), |plain| (plain, true));
    let kind = name.strip_suffix("-gradient")?;
    let items = top_level_arguments(body);
    let first = items.first()?;
    let head = match kind {
        "linear" => linear_head(first),
        "radial" => radial_head(first),
        "conic" => conic_head(first),
        _ => return None,
    };
    let skipped = usize::from(head.is_some());
    let stops = stops(items.get(skipped..)?, kind == "conic")?;
    let mut entries: Entries = vec![("kind", WireValue::Text(kind.to_owned()))];
    entries.extend(head.or_else(|| default_head(kind))?);
    entries.push(("isRepeating", WireValue::Bool(is_repeating)));
    entries.push(("stops", stops));
    Some(object(entries))
}
