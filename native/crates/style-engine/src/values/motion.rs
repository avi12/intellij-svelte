//! `transition` and `animation`: what moves, for how long and along which curve; the host runs it.

use crate::javascript::number::{format_number, is_decimal, js_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::{engine, wire};
use crate::values::value::split_value;
use crate::values::Translation;

const MILLISECONDS_PER_SECOND: f64 = 1000.0;
const BEZIER_POINTS: usize = 4;
const ALL: &str = "all";
const INFINITE: &str = "infinite";
const NO_ANIMATION: &str = "none";
const EASINGS: [(&str, [f64; 4]); 5] = [
    ("linear", [0.0, 0.0, 1.0, 1.0]),
    ("ease", [0.25, 0.1, 0.25, 1.0]),
    ("ease-in", [0.42, 0.0, 1.0, 1.0]),
    ("ease-out", [0.0, 0.0, 0.58, 1.0]),
    ("ease-in-out", [0.42, 0.0, 0.58, 1.0]),
];
const DEFAULT_EASING: [f64; 4] = [0.25, 0.1, 0.25, 1.0];
const DIRECTIONS: [&str; 4] = ["normal", "reverse", "alternate", "alternate-reverse"];
const FILLS: [&str; 4] = ["none", "forwards", "backwards", "both"];

/// The properties a transition or a keyframe can move, and the style keys each writes.
pub(crate) const ANIMATABLE: [(&str, &[&str]); 30] = [
    ("opacity", &[wire::OPACITY]),
    ("width", &[wire::WIDTH]),
    ("height", &[wire::HEIGHT]),
    ("min-width", &[wire::MIN_WIDTH]),
    ("min-height", &[wire::MIN_HEIGHT]),
    ("max-width", &[wire::MAX_WIDTH]),
    ("max-height", &[wire::MAX_HEIGHT]),
    (
        "margin",
        &[
            wire::MARGIN_TOP,
            wire::MARGIN_RIGHT,
            wire::MARGIN_BOTTOM,
            wire::MARGIN_LEFT,
        ],
    ),
    ("margin-top", &[wire::MARGIN_TOP]),
    ("margin-right", &[wire::MARGIN_RIGHT]),
    ("margin-bottom", &[wire::MARGIN_BOTTOM]),
    ("margin-left", &[wire::MARGIN_LEFT]),
    (
        "padding",
        &[
            wire::PADDING_TOP,
            wire::PADDING_RIGHT,
            wire::PADDING_BOTTOM,
            wire::PADDING_LEFT,
        ],
    ),
    ("padding-top", &[wire::PADDING_TOP]),
    ("padding-right", &[wire::PADDING_RIGHT]),
    ("padding-bottom", &[wire::PADDING_BOTTOM]),
    ("padding-left", &[wire::PADDING_LEFT]),
    ("color", &[wire::COLOR]),
    ("background-color", &[wire::BACKGROUND_COLOR]),
    ("font-size", &[wire::FONT_SIZE]),
    ("transform", &[wire::TRANSFORM]),
    ("translate", &[wire::TRANSLATE]),
    ("rotate", &[wire::ROTATE]),
    ("scale", &[wire::SCALE]),
    ("transform-origin", &[wire::TRANSFORM_ORIGIN]),
    ("filter", &[wire::FILTER]),
    (
        "background",
        &[
            wire::BACKGROUND_COLOR,
            wire::BACKGROUND_IMAGE,
            wire::BACKGROUND_POSITION,
            wire::BACKGROUND_SIZE,
            wire::BACKGROUND_REPEAT,
        ],
    ),
    ("background-image", &[wire::BACKGROUND_IMAGE]),
    ("background-position", &[wire::BACKGROUND_POSITION]),
    ("background-size", &[wire::BACKGROUND_SIZE]),
];

/// The keys whose `none` is a value to move from or to.
pub(crate) const EMPTIABLE: [&str; 5] = [
    wire::TRANSFORM,
    wire::TRANSLATE,
    wire::ROTATE,
    wire::SCALE,
    wire::FILTER,
];

/// Whether a style key is one the host can move.
pub(crate) fn is_animatable_key(key: &str) -> bool {
    ANIMATABLE.iter().any(|(_, keys)| keys.contains(&key))
}

fn milliseconds(text: &str) -> Option<f64> {
    if let Some(amount) = text
        .strip_suffix("ms")
        .filter(|amount| is_decimal(amount, true))
    {
        return Some(js_number(amount));
    }

    let amount = text
        .strip_suffix('s')
        .filter(|amount| is_decimal(amount, true))?;
    Some(js_number(amount) * MILLISECONDS_PER_SECOND)
}

fn easing_points(text: &str) -> Option<Vec<f64>> {
    let written = text
        .strip_prefix("cubic-bezier(")
        .and_then(|rest| rest.strip_suffix(')'))
        .filter(|inner| !inner.is_empty() && !inner.contains(')'));
    let Some(inner) = written else {
        return EASINGS
            .iter()
            .find(|(name, _)| *name == text)
            .map(|(_, points)| points.to_vec());
    };
    let points: Vec<f64> = inner.split(',').map(js_number).collect();
    let is_curve = points.len() == BEZIER_POINTS
        && points.iter().enumerate().all(|(index, point)| {
            let is_moment = index % 2 == 0;
            point.is_finite() && (!is_moment || (0.0..=1.0).contains(point))
        });
    is_curve.then_some(points)
}

fn words(numbers: &[f64]) -> Vec<String> {
    numbers.iter().copied().map(format_number).collect()
}

/// `transition`: one line per moved key, `key duration x1 y1 x2 y2 delay`.
pub(crate) fn transition(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let mut object = JsObject::new();
    let is_none = lower == NO_ANIMATION;
    if is_none {
        object.insert(wire::TRANSITIONS, WireValue::Null);
        return Ok(object);
    }

    let mut lines = Vec::new();
    for item in top_level_arguments(&lower) {
        match transition_entry(item) {
            Ok(entry) => lines.extend(entry),
            Err(reason) => {
                return Err(format!(
                    "\"{item}\" is not \"<property> <time> [easing] [delay]\" ({reason})"
                ))
            }
        }
    }

    object.insert(wire::TRANSITIONS, WireValue::List(lines));
    Ok(object)
}

fn transition_entry(item: &str) -> Result<Vec<String>, String> {
    let mut property: Option<String> = None;
    let mut easing: Option<Vec<f64>> = None;
    let mut times = Vec::new();
    for part in split_value(item) {
        if let Some(time) = milliseconds(&part) {
            times.push(time);
        } else if let Some(points) = easing_points(&part) {
            easing = Some(points);
        } else if property.is_none() {
            property = Some(part);
        } else {
            return Err(format!("\"{part}\" is not a time or an easing"));
        }
    }

    let (Some(property), Some(&duration)) = (property, times.first()) else {
        return Err("a property and a time are needed".to_owned());
    };
    let delay = times.get(1).copied().unwrap_or(0.0);
    let is_all = property == ALL;
    let keys: &[&str] = if is_all {
        &[ALL]
    } else {
        let Some((_, keys)) = ANIMATABLE.iter().find(|(name, _)| *name == property) else {
            let names: Vec<&str> = ANIMATABLE.iter().map(|(name, _)| *name).collect();
            return Err(format!(
                "\"{property}\" cannot move (it can: all, {})",
                names.join(", ")
            ));
        };
        keys
    };
    let easing = easing.unwrap_or_else(|| DEFAULT_EASING.to_vec());
    Ok(keys
        .iter()
        .map(|key| {
            let mut line = vec![(*key).to_owned(), format_number(duration)];
            line.extend(words(&easing));
            line.push(format_number(delay));
            line.join(" ")
        })
        .collect())
}

struct AnimationParts {
    name: Option<String>,
    easing: Vec<f64>,
    iterations: Option<f64>,
    direction: String,
    fill: String,
}

fn is_count(text: &str) -> bool {
    text == INFINITE || is_decimal(text, false)
}

fn read_animation_word(
    part: String,
    parts: &mut AnimationParts,
    times: &mut Vec<f64>,
) -> Result<(), String> {
    if let Some(time) = milliseconds(&part) {
        times.push(time);
    } else if let Some(points) = easing_points(&part) {
        parts.easing = points;
    } else if is_count(&part) {
        let is_infinite = part == INFINITE;
        parts.iterations = if is_infinite {
            None
        } else {
            Some(js_number(&part))
        };
    } else if DIRECTIONS.contains(&part.as_str()) {
        parts.direction = part;
    } else if FILLS.contains(&part.as_str()) {
        parts.fill = part;
    } else if parts.name.is_none() {
        parts.name = Some(part);
    } else {
        return Err(format!(
            "\"{part}\" is not a time, an easing, a count, a direction or a fill"
        ));
    }

    Ok(())
}

/// `animation`: one animation, its name kept for the engine and its timing for the host.
pub(crate) fn animation(value: &str) -> Translation {
    let is_list = top_level_arguments(value).len() > 1;
    if is_list {
        return Err("only one animation is supported, not a list".to_owned());
    }

    let mut parts = AnimationParts {
        name: None,
        easing: DEFAULT_EASING.to_vec(),
        iterations: Some(1.0),
        direction: "normal".to_owned(),
        fill: "none".to_owned(),
    };
    let mut times = Vec::new();
    let lower = js_trim(value).to_lowercase();
    for part in split_value(&lower) {
        read_animation_word(part, &mut parts, &mut times)?;
    }

    let is_none = lower == NO_ANIMATION;
    if is_none {
        parts.name = Some(NO_ANIMATION.to_owned());
    }

    let Some(name) = parts.name else {
        return Err("an animation needs a @keyframes name".to_owned());
    };
    let mut object = JsObject::new();
    let is_none = name == NO_ANIMATION;
    let name = if is_none {
        WireValue::Null
    } else {
        WireValue::Text(name)
    };
    object.insert(engine::ANIMATION_NAME, name);
    object.insert(
        wire::ANIMATION_DURATION,
        WireValue::Number(times.first().copied().unwrap_or(0.0)),
    );
    object.insert(
        wire::ANIMATION_DELAY,
        WireValue::Number(times.get(1).copied().unwrap_or(0.0)),
    );
    object.insert(
        wire::ANIMATION_EASING,
        WireValue::List(words(&parts.easing)),
    );
    let iterations = parts
        .iterations
        .map_or_else(|| INFINITE.to_owned(), format_number);
    object.insert(wire::ANIMATION_ITERATIONS, WireValue::Text(iterations));
    object.insert(wire::ANIMATION_DIRECTION, WireValue::Text(parts.direction));
    object.insert(wire::ANIMATION_FILL, WireValue::Text(parts.fill));
    Ok(object)
}

fn is_name(text: &str) -> bool {
    let mut chars = text.chars();
    let is_first = chars
        .next()
        .is_some_and(|first| first.is_ascii_lowercase() || first == '_' || first == '-');
    is_first
        && chars.all(|character| {
            character.is_ascii_alphanumeric() || character == '_' || character == '-'
        })
}

#[expect(
    clippy::unnecessary_wraps,
    reason = "every translator answers a `Translation`"
)]
fn single(key: &'static str, value: WireValue) -> Translation {
    let mut object = JsObject::new();
    object.insert(key, value);
    Ok(object)
}

fn keyword_of(key: &'static str, list: &[&str], text: &str) -> Translation {
    if list.contains(&text) {
        return single(key, WireValue::Text(text.to_owned()));
    }

    Err(format!("\"{text}\" is not {}", list.join(", ")))
}

/// One `animation-*` longhand, written to its one key.
pub(crate) fn animation_longhand(key: &'static str, value: &str) -> Translation {
    let text = js_trim(value).to_lowercase();
    let is_none = text == NO_ANIMATION;
    match key {
        engine::ANIMATION_NAME if is_name(&text) => single(
            key,
            if is_none {
                WireValue::Null
            } else {
                WireValue::Text(text)
            },
        ),
        engine::ANIMATION_NAME => Err(format!("\"{value}\" is not a name")),
        wire::ANIMATION_DURATION | wire::ANIMATION_DELAY => milliseconds(&text).map_or_else(
            || Err(format!("\"{value}\" is not a time")),
            |time| single(key, WireValue::Number(time)),
        ),
        wire::ANIMATION_EASING => easing_points(&text).map_or_else(
            || Err(format!("\"{value}\" is not an easing")),
            |points| single(key, WireValue::List(words(&points))),
        ),
        wire::ANIMATION_ITERATIONS if is_count(&text) => single(key, WireValue::Text(text)),
        wire::ANIMATION_ITERATIONS => Err(format!("\"{value}\" is not a count or infinite")),
        wire::ANIMATION_DIRECTION => keyword_of(key, &DIRECTIONS, &text),
        _ => keyword_of(key, &FILLS, &text),
    }
}
