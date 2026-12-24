//! How content scrolls: its scroll bars, where it comes to rest, how far it moves for an element,
//! and what a touch or a wheel may do.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::length_percentage;
use crate::values::translate::interaction::word_of;
use crate::values::translate::single;
use crate::values::translate::AUTO;
use crate::values::translate::MAX_BOX_VALUES;
use crate::values::value::{parse_color, split_value};
use crate::values::Translation;

const NONE: &str = "none";

/// The values of `scrollbar-width`.
pub(crate) const SCROLLBAR_WIDTHS: &[&str] = &[AUTO, "thin", NONE];

/// The values of `scroll-behavior`.
pub(crate) const SCROLL_BEHAVIORS: &[&str] = &[AUTO, "smooth"];

/// The values of `overflow-anchor` and `scroll-axis-lock`.
pub(crate) const AUTO_OR_NONE: &[&str] = &[AUTO, NONE];

/// The values of `scroll-initial-target`.
pub(crate) const INITIAL_TARGETS: &[&str] = &[NONE, "nearest"];

/// The values of `scroll-snap-stop`.
pub(crate) const SNAP_STOPS: &[&str] = &["normal", "always"];

/// The values of `overscroll-behavior` on one axis.
pub(crate) const OVERSCROLLS: &[&str] = &[AUTO, "contain", NONE];

/// The four `scroll-margin` keys, in the order the shorthand lists them.
pub(crate) const SCROLL_MARGIN: [&str; 4] = [
    wire::SCROLL_MARGIN_TOP,
    wire::SCROLL_MARGIN_RIGHT,
    wire::SCROLL_MARGIN_BOTTOM,
    wire::SCROLL_MARGIN_LEFT,
];

/// The four `scroll-padding` keys, in the order the shorthand lists them.
pub(crate) const SCROLL_PADDING: [&str; 4] = [
    wire::SCROLL_PADDING_TOP,
    wire::SCROLL_PADDING_RIGHT,
    wire::SCROLL_PADDING_BOTTOM,
    wire::SCROLL_PADDING_LEFT,
];

const SNAP_AXES: [(&str, &str); 5] = [
    ("x", "x"),
    ("inline", "x"),
    ("y", "y"),
    ("block", "y"),
    ("both", "both"),
];

const PROXIMITY: &str = "proximity";

const STRICTNESSES: &[&str] = &["mandatory", PROXIMITY];

const SNAP_ALIGNS: &[&str] = &[NONE, "start", "end", "center"];

const SIDEWAYS: [(&str, &[&str]); 3] = [
    ("pan-x", &["left", "right"]),
    ("pan-left", &["left"]),
    ("pan-right", &["right"]),
];

const UPRIGHT: [(&str, &[&str]); 3] = [
    ("pan-y", &["up", "down"]),
    ("pan-up", &["up"]),
    ("pan-down", &["down"]),
];

const PINCH_ZOOM: &str = "pinch-zoom";

fn lower_words(value: &str) -> Vec<String> {
    split_value(value)
        .iter()
        .map(|word| word.to_lowercase())
        .collect()
}

/// `scrollbar-color`: `auto`, or the thumb's color and the track's.
pub(crate) fn scrollbar_color(value: &str) -> Translation {
    let parts = split_value(value);
    let mut object = JsObject::new();
    let is_auto = parts.len() == 1
        && parts
            .first()
            .is_some_and(|part| part.eq_ignore_ascii_case(AUTO));
    if is_auto {
        object.insert(wire::SCROLLBAR_THUMB, WireValue::Null);
        object.insert(wire::SCROLLBAR_TRACK, WireValue::Null);
        return Ok(object);
    }

    let colors: Vec<String> = parts.iter().filter_map(|part| parse_color(part)).collect();
    let is_paired = colors.len() == parts.len();
    let [thumb, track] = colors.as_slice() else {
        return Err(unpaired(value));
    };
    if !is_paired {
        return Err(unpaired(value));
    }

    object.insert(wire::SCROLLBAR_THUMB, WireValue::Text(thumb.clone()));
    object.insert(wire::SCROLLBAR_TRACK, WireValue::Text(track.clone()));
    Ok(object)
}

fn unpaired(value: &str) -> String {
    format!("\"{value}\" is not \"auto\" or \"<thumb color> <track color>\"")
}

/// `scrollbar-gutter`: `auto`, `stable`, and `both-edges` beside it.
pub(crate) fn scrollbar_gutter(value: &str) -> Translation {
    let mut words = lower_words(value);
    words.sort_unstable_by(|first, second| second.cmp(first));
    let written = words.join(" ");
    let gutter = match written.as_str() {
        AUTO => WireValue::Null,
        "stable" | "stable both-edges" => WireValue::Text(written),
        _ => {
            return Err(format!(
                "\"{value}\" is not \"auto\", \"stable\" or \"stable both-edges\""
            ))
        }
    };
    single(wire::SCROLLBAR_GUTTER, gutter)
}

/// `overscroll-behavior` and its axes: one word for every key, or one each.
pub(crate) fn overscroll(keys: &[&'static str], value: &str) -> Translation {
    let words = split_value(value);
    let is_malformed = words.is_empty() || words.len() > keys.len();
    if is_malformed {
        return Err(format!(
            "\"{value}\" is not {} of {}",
            if keys.len() > 1 {
                "one or two words"
            } else {
                "one word"
            },
            OVERSCROLLS.join(", ")
        ));
    }

    let mut object = JsObject::new();
    for (i_key, key) in keys.iter().enumerate() {
        if let Some(word) = words.get(i_key).or_else(|| words.first()) {
            object.insert(*key, WireValue::Text(word_of(OVERSCROLLS, word)?));
        }
    }

    Ok(object)
}

/// Writes one to four values to sides, copied to the sides left out as CSS does. Two keys are the
/// start and the end of an axis, one is a single side.
fn sides(
    keys: &[&'static str],
    value: &str,
    read: impl Fn(&str) -> Result<WireValue, String>,
) -> Translation {
    let words = split_value(value);
    let most = keys.len().min(MAX_BOX_VALUES);
    let is_malformed = words.is_empty() || words.len() > most;
    if is_malformed {
        return Err(format!("\"{value}\" is not one to {most} lengths"));
    }

    let mut object = JsObject::new();
    for (i_side, key) in keys.iter().enumerate() {
        // The side across is copied first, then the first value of all
        let across = i_side.checked_sub(2);
        let word = words
            .get(i_side)
            .or_else(|| across.and_then(|i_across| words.get(i_across)))
            .or_else(|| words.first());
        if let Some(word) = word {
            object.insert(*key, read(word)?);
        }
    }

    Ok(object)
}

/// `scroll-margin`, its axes and its sides: lengths in px, which may be negative.
pub(crate) fn scroll_margin(keys: &[&'static str], value: &str) -> Translation {
    sides(keys, value, |word| {
        match length_percentage(word).map(|length| length.to_wire()) {
            Some(WireValue::Number(pixels)) => Ok(WireValue::Number(pixels)),
            _ => Err(format!("\"{word}\" is not a length in px")),
        }
    })
}

/// `scroll-padding`, its axes and its sides: `auto`, a length or a share of the scroll pane.
pub(crate) fn scroll_padding(keys: &[&'static str], value: &str) -> Translation {
    sides(keys, value, |word| {
        let is_auto = word.eq_ignore_ascii_case(AUTO);
        if is_auto {
            return Ok(WireValue::Null);
        }

        length_percentage(word)
            .filter(|length| !length.is_negative())
            .map(|length| length.to_wire())
            .ok_or_else(|| {
                format!("\"{word}\" is not \"auto\", a length in px or a percentage, from 0 up")
            })
    })
}

/// `scroll-snap-type`: `none`, or an axis and how strictly it snaps.
pub(crate) fn scroll_snap_type(value: &str) -> Translation {
    let words = lower_words(value);
    let names: Vec<&str> = words.iter().map(String::as_str).collect();
    let (axis, strictness) = match names.as_slice() {
        [NONE] => return single(wire::SCROLL_SNAP_TYPE, WireValue::Null),
        [axis] => (*axis, PROXIMITY),
        [axis, strictness] => (*axis, *strictness),
        _ => ("", ""),
    };
    let found = SNAP_AXES.iter().find(|(name, _)| *name == axis);
    let Some((_, direction)) = found.filter(|_| STRICTNESSES.contains(&strictness)) else {
        return Err(format!(
            "\"{value}\" is not \"none\" or an axis (x, y, block, inline, both), with \"mandatory\" or \"proximity\" after it"
        ));
    };

    single(
        wire::SCROLL_SNAP_TYPE,
        WireValue::List(vec![(*direction).to_owned(), strictness.to_owned()]),
    )
}

/// `scroll-snap-align`: where the element comes to rest, down and across.
pub(crate) fn scroll_snap_align(value: &str) -> Translation {
    let words = lower_words(value);
    let is_known = words
        .iter()
        .all(|word| SNAP_ALIGNS.contains(&word.as_str()));
    let (down, across) = match words.as_slice() {
        [both] if is_known => (both, both),
        [down, across] if is_known => (down, across),
        _ => {
            return Err(format!(
                "\"{value}\" is not one or two of {}",
                SNAP_ALIGNS.join(", ")
            ))
        }
    };
    let is_free = down == NONE && across == NONE;
    let align = if is_free {
        WireValue::Null
    } else {
        WireValue::List(vec![down.clone(), across.clone()])
    };
    single(wire::SCROLL_SNAP_ALIGN, align)
}

fn directions_of(
    word: &str,
    table: &[(&str, &'static [&'static str])],
) -> Option<&'static [&'static str]> {
    table
        .iter()
        .find(|(name, _)| *name == word)
        .map(|(_, directions)| *directions)
}

/// `touch-action`: the ways a finger may scroll from here; no pinch zooms in an IDE.
pub(crate) fn touch_action(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    match lower.as_str() {
        AUTO | "manipulation" => return single(wire::TOUCH_ACTION, WireValue::Null),
        NONE => return single(wire::TOUCH_ACTION, WireValue::List(Vec::new())),
        _ => {}
    }

    let mut sideways: Option<&[&str]> = None;
    let mut upright: Option<&[&str]> = None;
    let mut is_pinching = false;
    for word in split_value(&lower) {
        let across = directions_of(&word, &SIDEWAYS);
        let down = directions_of(&word, &UPRIGHT);
        let is_pinch = word == PINCH_ZOOM;
        let is_repeated = (across.is_some() && sideways.is_some())
            || (down.is_some() && upright.is_some())
            || (is_pinch && is_pinching);
        let is_unknown = across.is_none() && down.is_none() && !is_pinch;
        let is_misplaced = is_repeated || is_unknown;
        if is_misplaced {
            return Err(format!(
                "\"{value}\" is not \"auto\", \"none\", \"manipulation\" or one each of pan-x (pan-left, pan-right), pan-y (pan-up, pan-down) and pinch-zoom"
            ));
        }

        sideways = sideways.or(across);
        upright = upright.or(down);
        is_pinching |= is_pinch;
    }

    let allowed = sideways
        .into_iter()
        .chain(upright)
        .flatten()
        .map(|direction| (*direction).to_owned())
        .collect();
    single(wire::TOUCH_ACTION, WireValue::List(allowed))
}
