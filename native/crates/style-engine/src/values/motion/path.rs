//! `offset-path` and its kin: a way through the plane an element moves along, how far along it the
//! element is and how it is turned there.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::name_end;
use crate::values::keys::wire;
use crate::values::motion::list::keyword_in;
use crate::values::motion::scroll::{object, text};
use crate::values::motion::NONE;
use crate::values::read::{angle, length_percentage};
use crate::values::translate::position::{is_position_word, position};
use crate::values::translate::shapes::basic::basic_shape;
use crate::values::translate::shapes::point;
use crate::values::value::split_value;
use crate::values::Translation;

const AUTO: &str = "auto";
const NORMAL: &str = "normal";
const REVERSE: &str = "reverse";
const CONTAIN: &str = "contain";
const HALF_TURN: f64 = 180.0;
const RAY: &str = "ray";
const RAY_SIZES: [&str; 5] = [
    "closest-side",
    "closest-corner",
    "farthest-side",
    "farthest-corner",
    "sides",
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
const NO_PATH_ELEMENTS: &str = "there is no document whose <path> url(#...) could name: write the way as path(\"...\") or shape()";

fn refused(value: &str, what: &str) -> String {
    format!("\"{value}\" is not {what}")
}

// `ray(45deg closest-side contain at 10px 50%)`
fn ray(word: &str) -> Option<WireValue> {
    let (name, inner) = word.strip_suffix(')')?.split_once('(')?;
    if !name.eq_ignore_ascii_case(RAY) {
        return None;
    }

    let mut words = split_value(&inner.to_lowercase());
    let mut entries = vec![("kind", text(RAY))];
    if let Some(i_at) = words.iter().position(|word| word == "at") {
        let place = words.split_off(i_at);
        entries.push(("at", point(&position(place.get(1..)?)?)));
    }

    let mut degrees = None;
    let mut size = None;
    let mut is_contained = false;
    for word in &words {
        let as_size = keyword_in(&RAY_SIZES, word).filter(|_| size.is_none());
        let is_contain = word == CONTAIN && !is_contained;
        if as_size.is_some() {
            size = as_size;
        } else if is_contain {
            is_contained = true;
        } else if degrees.is_none() {
            degrees = Some(angle(word)?);
        } else {
            return None;
        }
    }

    entries.push(("degrees", WireValue::Number(degrees?)));
    entries.push(("size", text(size.unwrap_or("closest-side"))));
    entries.push(("isContained", WireValue::Bool(is_contained)));
    Some(WireValue::Object(object(entries)))
}

// A way, a box, or a way in a box; `None` when it is neither.
fn way(words: &[String]) -> Option<WireValue> {
    let mut found = JsObject::new();
    for word in words {
        let (key, value) = match keyword_in(&BOXES, word) {
            Some(name) => ("box", text(name)),
            None => ("shape", ray(word).or_else(|| basic_shape(word))?),
        };
        if found.get(key).is_some() {
            return None;
        }

        found.insert(key, value);
    }

    (!found.is_empty()).then_some(WireValue::Object(found))
}

fn path_value(words: &[String], value: &str) -> Result<WireValue, String> {
    let is_none = words.len() == 1 && words.iter().all(|word| word.eq_ignore_ascii_case(NONE));
    if is_none {
        return Ok(WireValue::Null);
    }

    let is_element = words
        .iter()
        .any(|word| word.to_lowercase().starts_with("url("));
    if is_element {
        return Err(format!("\"{value}\" cannot work here: {NO_PATH_ELEMENTS}"));
    }

    way(words).ok_or_else(|| {
        refused(
            value,
            "none, ray(), path(), a shape such as circle(), or a box",
        )
    })
}

/// `offset-path`.
pub(crate) fn offset_path(value: &str) -> Translation {
    let path = path_value(&split_value(value), value)?;
    Ok(object(vec![(wire::OFFSET_PATH, path)]))
}

fn distance_value(word: &str) -> Option<WireValue> {
    length_percentage(word).map(|length| length.to_wire())
}

/// `offset-distance`.
pub(crate) fn offset_distance(value: &str) -> Translation {
    let distance = distance_value(value)
        .ok_or_else(|| refused(value, "a length or a percentage of the way"))?;
    Ok(object(vec![(wire::OFFSET_DISTANCE, distance)]))
}

// `auto`, `reverse`, an angle, or one of the first two and an angle.
fn rotation(words: &[String]) -> Option<WireValue> {
    let mut turn: Option<f64> = None;
    let mut direction = None;
    for word in words {
        let as_direction = keyword_in(&[AUTO, REVERSE], word).filter(|_| direction.is_none());
        if as_direction.is_some() {
            direction = as_direction;
        } else if turn.is_none() {
            turn = Some(angle(word)?);
        } else {
            return None;
        }
    }

    let is_said = turn.is_some() || direction.is_some();
    let is_reversed = direction == Some(REVERSE);
    let reversed = if is_reversed { HALF_TURN } else { 0.0 };
    is_said.then(|| {
        WireValue::Object(object(vec![
            ("isAlong", WireValue::Bool(direction.is_some())),
            ("degrees", WireValue::Number(turn.unwrap_or(0.0) + reversed)),
        ]))
    })
}

/// `offset-rotate`.
pub(crate) fn offset_rotate(value: &str) -> Translation {
    let rotation = rotation(&split_value(value))
        .ok_or_else(|| refused(value, "auto, reverse, an angle, or one with an angle"))?;
    Ok(object(vec![(wire::OFFSET_ROTATE, rotation)]))
}

fn place(words: &[String]) -> Option<WireValue> {
    let lower: Vec<String> = words.iter().map(|word| word.to_lowercase()).collect();
    position(&lower).map(|place| point(&place))
}

/// `offset-anchor`: the point of the element that sits on the way, `auto` for its transform origin.
pub(crate) fn offset_anchor(value: &str) -> Translation {
    let is_auto = js_trim(value).eq_ignore_ascii_case(AUTO);
    let anchor = if is_auto {
        WireValue::Null
    } else {
        place(&split_value(value)).ok_or_else(|| refused(value, "auto or a position"))?
    };
    Ok(object(vec![(wire::OFFSET_ANCHOR, anchor)]))
}

fn start(words: &[String]) -> Option<WireValue> {
    let alone = match words {
        [only] => keyword_in(&[AUTO, NORMAL], only),
        _ => None,
    };
    match alone {
        Some(NORMAL) => Some(WireValue::Null),
        Some(_) => Some(text(AUTO)),
        None => place(words),
    }
}

/// `offset-position`: where a way without a place of its own starts.
pub(crate) fn offset_position(value: &str) -> Translation {
    let start =
        start(&split_value(value)).ok_or_else(|| refused(value, "normal, auto or a position"))?;
    Ok(object(vec![(wire::OFFSET_POSITION, start)]))
}

// Whether a word names a way: `none`, a box, or a function that is no length.
fn is_way(word: &str) -> bool {
    let is_word = word.eq_ignore_ascii_case(NONE) || keyword_in(&BOXES, word).is_some();
    let is_function = word
        .get(name_end(word)..)
        .is_some_and(|rest| rest.starts_with('('));
    is_word || (is_function && length_percentage(word).is_none())
}

/// `offset`: `[position] <path> [distance] [rotate] [/ anchor]`.
pub(crate) fn offset(value: &str) -> Translation {
    let words = split_value(value);
    let i_slash = words
        .iter()
        .position(|word| word == "/")
        .unwrap_or(words.len());
    let (front, anchor) = words.split_at_checked(i_slash).unwrap_or((&words, &[]));
    let ways = front.iter().filter(|word| is_way(word)).count();
    let i_way = front
        .iter()
        .position(|word| is_way(word))
        .unwrap_or(front.len());
    let (place, rest) = front.split_at_checked(i_way).unwrap_or((front, &[]));
    let is_placed = place.iter().all(|word| {
        is_position_word(&word.to_lowercase()) || keyword_in(&[AUTO, NORMAL], word).is_some()
    });
    let (way, more) = rest.split_at_checked(ways).unwrap_or((rest, &[]));
    let (distances, turns): (Vec<String>, Vec<String>) = more
        .iter()
        .cloned()
        .partition(|word| distance_value(word).is_some() && word != "0");
    let form = || {
        refused(
            value,
            "\"[position] <path> [distance] [rotate] [/ anchor]\"",
        )
    };
    let is_malformed = !is_placed || front.is_empty() || distances.len() > 1;
    if is_malformed {
        return Err(form());
    }

    let position = if place.is_empty() {
        WireValue::Null
    } else {
        start(place).ok_or_else(form)?
    };
    let path = if way.is_empty() {
        WireValue::Null
    } else {
        path_value(way, value)?
    };
    let distance = distances
        .first()
        .map_or(Some(WireValue::Null), |word| distance_value(word));
    let rotate = if turns.is_empty() {
        Some(WireValue::Null)
    } else {
        rotation(&turns)
    };
    let mut keys = object(vec![
        (wire::OFFSET_POSITION, position),
        (wire::OFFSET_PATH, path),
        (wire::OFFSET_DISTANCE, distance.ok_or_else(form)?),
        (wire::OFFSET_ROTATE, rotate.ok_or_else(form)?),
        (wire::OFFSET_ANCHOR, WireValue::Null),
    ]);
    let has_anchor = i_slash < words.len();
    if has_anchor {
        let written = anchor.get(1..).unwrap_or(&[]).join(" ");
        keys.assign(&offset_anchor(&written)?);
    }

    Ok(keys)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn written(translation: Translation) -> String {
        translation.map_or_else(|reason| reason, |keys| keys.to_json())
    }

    #[test]
    fn reads_a_ray_and_a_way_in_a_box() {
        assert_eq!(
            written(offset_path("ray(45deg contain at 10px 50%) content-box")),
            r#"{"offsetPath":{"shape":{"kind":"ray","at":{"x":{"amount":10,"isShare":false},"y":{"amount":0.5,"isShare":true}},"degrees":45,"size":"closest-side","isContained":true},"box":"content-box"}}"#
        );
        assert_eq!(
            written(offset_path("margin-box")),
            r#"{"offsetPath":{"box":"margin-box"}}"#
        );
        assert!(written(offset_path("url(#way)")).contains("cannot work here"));
        assert!(written(offset_path("ray(closest-side)")).contains("is not none"));
    }

    #[test]
    fn reads_how_an_element_turns_on_its_way() {
        assert_eq!(
            written(offset_rotate("reverse 30deg")),
            r#"{"offsetRotate":{"isAlong":true,"degrees":210}}"#
        );
        assert_eq!(
            written(offset_rotate("0.25turn")),
            r#"{"offsetRotate":{"isAlong":false,"degrees":90}}"#
        );
        assert!(written(offset_rotate("auto auto")).contains("is not auto"));
    }

    #[test]
    fn the_shorthand_sets_every_part() {
        let all = written(offset(
            "10px 20px path(\"M0 0 L10 10\") 50% reverse / left top",
        ));
        for part in [
            r#""offsetPosition":{"x":{"amount":10"#,
            r#""offsetPath":{"shape":{"kind":"path""#,
            r#""offsetDistance":"50%""#,
            r#""offsetRotate":{"isAlong":true,"degrees":180}"#,
            r#""offsetAnchor":{"x":{"amount":0"#,
        ] {
            assert!(all.contains(part), "{part} in {all}");
        }

        assert_eq!(
            written(offset("none")),
            r#"{"offsetPosition":null,"offsetPath":null,"offsetDistance":null,"offsetRotate":null,"offsetAnchor":null}"#
        );
        assert!(written(offset("sideways")).contains("is not"));
    }
}
