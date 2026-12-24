//! A gradient as the host reads it: an object with its kind, its geometry, whether it repeats and
//! its stops, each color finished as a number and each position a length or a share.

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::color::{argb, Interpolation};
use crate::values::evaluate::top_level_arguments;
use crate::values::read::{
    angle, angle_percentage, length_percentage, percentage, LengthPercentage,
};
use crate::values::translate::images::ramp::between;
use crate::values::translate::position::position;
use crate::values::translate::shapes::{
    measure, measured, measured_size, object, point, tagged, Entries,
};
use crate::values::value::{parse_color, split_value};

const TURN: f64 = 360.0;
const PERCENT: f64 = 100.0;
const CURRENT_COLOR: &str = "currentcolor";
/// How a color begins that blends in Oklab unless the gradient says otherwise.
const MODERN_COLORS: [&str; 5] = ["oklab(", "oklch(", "lab(", "lch(", "color("];
const DEFAULT_ANGLE: f64 = 180.0;
const FARTHEST_CORNER: &str = "farthest-corner";
const EXTENTS: [&str; 4] = [
    "closest-side",
    "closest-corner",
    "farthest-side",
    "farthest-corner",
];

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

fn linear_head(words: &[String]) -> Option<Entries> {
    let words: Vec<&str> = words.iter().map(String::as_str).collect();
    match words.as_slice() {
        ["to", sides @ ..] => Some(linear_entries(0.0, Some(side(sides)?))),
        [turn] => Some(linear_entries(angle(turn)?, None)),
        _ => None,
    }
}

fn center() -> Option<[LengthPercentage; 2]> {
    position(&["center".to_owned()])
}

// The words before `at`, and the position after it, the center when there is none.
fn at_position(words: &[String]) -> Option<(&[String], [LengthPercentage; 2])> {
    let Some(i_at) = words.iter().position(|word| word == "at") else {
        return Some((words, center()?));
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
fn radial_head(words: &[String]) -> Option<Entries> {
    let (shape_words, place) = at_position(words)?;
    let mut shape = None;
    let mut extent = None;
    let mut radii = Vec::new();
    for word in shape_words {
        match word.as_str() {
            "circle" => shape = Some("circle"),
            "ellipse" => shape = Some("ellipse"),
            keyword if EXTENTS.contains(&keyword) => extent = Some(keyword),
            length => radii.push(measured_size(length)?),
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
    Some(radial_entries(shape, extent, radii, point(&place)))
}

// `from 45deg at center`
fn conic_head(words: &[String]) -> Option<Entries> {
    let (rest, place) = at_position(words)?;
    let from = match rest {
        [] if !words.is_empty() => 0.0,
        [keyword, turn] if keyword == "from" => angle(turn)?,
        _ => return None,
    };
    Some(vec![
        ("from", WireValue::Number(from)),
        ("center", point(&place)),
    ])
}

// Where a stop or a hint is: a length or a percentage; around a cone, an angle or a percentage.
fn stop_position(text: &str, is_conic: bool) -> Option<WireValue> {
    if !is_conic {
        return measured(text);
    }

    if percentage(text).is_some() {
        return measured(text);
    }

    let share = angle_percentage(text)? / TURN * PERCENT;
    length_percentage(&format!("{share}%")).map(|share| measure(&share))
}

// One color of a gradient as it is written, since a color beyond sRGB blends as itself; `None` for the text color, which
// only the host knows.
struct Stop {
    color: Option<String>,
    position: Option<WireValue>,
}

enum Item {
    Stop(Stop),
    // Where the color half way between its neighbors is
    Hint(WireValue),
}

// `red`, `red 10%`, `10% 20% red` (two stops of one color) or `30%` (a hint).
fn read_item(item: &str, is_conic: bool) -> Option<Vec<Item>> {
    let mut color = None;
    let mut positions = Vec::new();
    for word in split_value(item) {
        let is_text_color = word == CURRENT_COLOR;
        if is_text_color {
            color = Some(None);
        } else if let Some(position) = stop_position(&word, is_conic) {
            positions.push(position);
        } else {
            parse_color(&word)?;
            color = Some(Some(word));
        }
    }

    let is_overplaced = positions.len() > 2;
    if is_overplaced {
        return None;
    }

    let Some(color) = color else {
        let is_hint = positions.len() == 1;
        return is_hint.then(|| positions.into_iter().map(Item::Hint).collect());
    };
    let stop = |position| {
        Item::Stop(Stop {
            color: color.clone(),
            position,
        })
    };
    if positions.is_empty() {
        return Some(vec![stop(None)]);
    }

    Some(
        positions
            .into_iter()
            .map(|found| stop(Some(found)))
            .collect(),
    )
}

// A hint stands between two stops, never first, last or beside another.
fn is_hinted_well(items: &[Item]) -> bool {
    let is_hint = |item: Option<&Item>| item.is_none_or(|item| matches!(item, Item::Hint(_)));
    items.iter().enumerate().all(|(i_item, item)| {
        let is_stop = matches!(item, Item::Stop(_));
        let is_free = |i_side: Option<usize>| !is_hint(i_side.and_then(|i_side| items.get(i_side)));
        is_stop || (is_free(i_item.checked_sub(1)) && is_free(i_item.checked_add(1)))
    })
}

// The colors on the way from a stop to the next one, when a straight line through sRGB is not it.
fn ramp_after(items: &[Item], i_stop: usize, how: Interpolation) -> Vec<i32> {
    let color_of = |item: &Item| match item {
        Item::Stop(stop) => stop.color.clone(),
        Item::Hint(_) => None,
    };
    let next = items
        .iter()
        .skip(i_stop + 1)
        .find(|item| matches!(item, Item::Stop(_)));
    let (Some(from), Some(to)) = (
        items.get(i_stop).and_then(color_of),
        next.and_then(color_of),
    ) else {
        return Vec::new();
    };
    between(&from, &to, how).unwrap_or_default()
}

fn written_item(items: &[Item], i_item: usize, how: Interpolation) -> Option<WireValue> {
    let stop = match items.get(i_item)? {
        Item::Hint(position) => {
            return Some(object(vec![
                ("isHint", WireValue::Bool(true)),
                ("position", position.clone()),
            ]))
        }
        Item::Stop(stop) => stop,
    };
    let color = match &stop.color {
        Some(color) => WireValue::Number(f64::from(argb(&parse_color(color)?)?)),
        None => WireValue::Null,
    };
    let mut entries = vec![
        ("color", color),
        ("position", stop.position.clone().unwrap_or(WireValue::Null)),
    ];
    let ramp = ramp_after(items, i_item, how);
    if !ramp.is_empty() {
        let colors = ramp
            .into_iter()
            .map(|color| WireValue::Number(f64::from(color)))
            .collect();
        entries.push(("ramp", WireValue::Array(colors)));
    }

    Some(object(entries))
}

fn stops(written: &[&str], is_conic: bool, how: Interpolation) -> Option<WireValue> {
    let mut items = Vec::new();
    for item in written {
        items.extend(read_item(item, is_conic)?);
    }

    let is_empty = items.is_empty() || !is_hinted_well(&items);
    if is_empty {
        return None;
    }

    // A single stop is one color everywhere, which a second one of it says too
    if let [Item::Stop(only)] = items.as_slice() {
        let color = only.color.clone();
        items.push(Item::Stop(Stop {
            color,
            position: None,
        }));
    }

    (0..items.len())
        .map(|i_item| written_item(&items, i_item, how))
        .collect::<Option<Vec<_>>>()
        .map(WireValue::Array)
}

fn default_head(kind: &str) -> Option<Entries> {
    let center = point(&center()?);
    match kind {
        "linear" => Some(linear_entries(DEFAULT_ANGLE, None)),
        "radial" => Some(radial_entries(
            "ellipse",
            FARTHEST_CORNER,
            Vec::new(),
            center,
        )),
        "conic" => Some(vec![("from", WireValue::Number(0.0)), ("center", center)]),
        _ => None,
    }
}

// Takes `in <space> [<way> hue]` out of the words before the stops.
fn take_interpolation(words: &mut Vec<String>) -> Option<Interpolation> {
    let i_in = words.iter().position(|word| word == "in")?;
    let (how, taken) = Interpolation::read(words.get(i_in + 1..)?)?;
    words.drain(i_in..=i_in + taken);
    Some(how)
}

fn default_interpolation(stops: &[&str]) -> Interpolation {
    let is_modern = stops.iter().any(|stop| {
        split_value(stop)
            .iter()
            .any(|word| MODERN_COLORS.iter().any(|name| word.starts_with(name)))
    });
    if is_modern {
        Interpolation::MODERN
    } else {
        Interpolation::LEGACY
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
    let mut words = split_value(items.first()?);
    let how = take_interpolation(&mut words);
    let head = match kind {
        "linear" => linear_head(&words),
        "radial" => radial_head(&words),
        "conic" => conic_head(&words),
        _ => return None,
    };
    let is_unread = how.is_some() && head.is_none() && !words.is_empty();
    if is_unread {
        return None;
    }

    let is_head = head.is_some() || how.is_some();
    let written = items.get(usize::from(is_head)..)?;
    let stops = stops(
        written,
        kind == "conic",
        how.unwrap_or_else(|| default_interpolation(written)),
    )?;
    let mut entries = head.or_else(|| default_head(kind))?;
    entries.push(("isRepeating", WireValue::Bool(is_repeating)));
    entries.push(("stops", stops));
    Some(tagged(kind, entries))
}
