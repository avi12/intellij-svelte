//! What a control lets the user do and how it answers: its caret, its accent, its native look,
//! whether the pointer and the keyboard reach it, and how it is read out.

use crate::javascript::number::{is_decimal, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::read::time;
use crate::values::translate::color;
use crate::values::translate::interaction::{unknown, word_of};
use crate::values::translate::single;
use crate::values::translate::AUTO;
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";

const NORMAL: &str = "normal";

const CARET_SHAPES: &[&str] = &[AUTO, "bar", "block", "underscore"];

const CARET_ANIMATIONS: &[&str] = &[AUTO, "manual"];

/// The most words the `caret` shorthand takes: a color, an animation and a shape.
const CARET_PARTS: usize = 3;

/// The values of `user-select`; `contain` is what an editable element does by itself.
pub(crate) const USER_SELECTS: &[&str] = &[AUTO, "text", NONE, "all"];

/// The values of `interactivity`.
pub(crate) const INTERACTIVITIES: &[&str] = &[AUTO, "inert"];

/// The values of `window-drag`.
pub(crate) const WINDOW_DRAGS: &[&str] = &[NONE, "move"];

/// The values of `ime-mode`.
pub(crate) const IME_MODES: &[&str] = &[AUTO, NORMAL, "active", "inactive", "disabled"];

// `auto`, and what SVG says of its shapes: a component is one box, so each of these is `auto` on it.
const POINTER_TARGETS: &[&str] = &[
    AUTO,
    "bounding-box",
    "visiblepainted",
    "visiblefill",
    "visiblestroke",
    "visible",
    "painted",
    "fill",
    "stroke",
    "all",
];

const NO_LOOK: &[&str] = &[NONE, "base-select"];

// Kept from before `appearance` was a standard: each means `auto`.
const NATIVE_LOOKS: &[&str] = &[
    AUTO,
    "button",
    "checkbox",
    "listbox",
    "menulist",
    "menulist-button",
    "meter",
    "progress-bar",
    "radio",
    "searchfield",
    "textarea",
    "textfield",
];

const RESIZES: [(&str, &str); 6] = [
    (NONE, NONE),
    ("both", "both"),
    ("horizontal", "horizontal"),
    ("inline", "horizontal"),
    ("vertical", "vertical"),
    ("block", "vertical"),
];

const FRAME_SIZINGS: [(&str, &str); 4] = [
    ("content-height", "height"),
    ("content-block-size", "height"),
    ("content-width", "width"),
    ("content-inline-size", "width"),
];

const SPOKEN: &[&str] = &["spell-out", "digits"];

const PUNCTUATION: &[&str] = &["literal-punctuation", "no-punctuation"];

const LIGHT: &str = "light";

const DARK: &str = "dark";

const ONLY: &str = "only";

const RANGE_LIMITS: &[&str] = &["standard", "no-limit", "constrained"];

const RANGE_MIX: &str = "dynamic-range-limit-mix(";

/// A color, or `auto`, which leaves the choice to the IDE.
pub(crate) fn auto_color(key: &'static str, value: &str) -> Translation {
    let is_auto = js_trim(value).eq_ignore_ascii_case(AUTO);
    if is_auto {
        return single(key, WireValue::Null);
    }

    color(key, value)
}

/// `caret-shape`.
pub(crate) fn caret_shape(value: &str) -> Translation {
    single(
        wire::CARET_SHAPE,
        WireValue::Text(word_of(CARET_SHAPES, value)?),
    )
}

/// `caret-animation`: whether the text cursor blinks.
pub(crate) fn caret_animation(value: &str) -> Translation {
    single(
        wire::CARET_ANIMATION,
        WireValue::Text(word_of(CARET_ANIMATIONS, value)?),
    )
}

/// `caret`: the color, the animation and the shape, in any order; what it leaves out is `auto`.
pub(crate) fn caret(value: &str) -> Translation {
    let parts = split_value(value);
    let is_malformed = parts.is_empty() || parts.len() > CARET_PARTS;
    if is_malformed {
        return Err(format!(
            "\"{value}\" is not \"<color> <animation> <shape>\", in any order"
        ));
    }

    let mut object = auto_color(wire::CARET_COLOR, AUTO)?;
    object.assign(&caret_animation(AUTO)?);
    object.assign(&caret_shape(AUTO)?);
    for part in parts.iter().filter(|part| !part.eq_ignore_ascii_case(AUTO)) {
        let read = caret_shape(part)
            .or_else(|_| caret_animation(part))
            .or_else(|_| auto_color(wire::CARET_COLOR, part))
            .map_err(|_| {
                format!("\"{part}\" is not a color, a caret-shape or a caret-animation")
            })?;
        object.assign(&read);
    }

    Ok(object)
}

/// `pointer-events`: `none` lets the pointer through to what is under the element.
pub(crate) fn pointer_events(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_through = lower == NONE;
    if is_through {
        return single(wire::POINTER_EVENTS, WireValue::Text(lower));
    }

    if POINTER_TARGETS.contains(&lower.as_str()) {
        return single(wire::POINTER_EVENTS, WireValue::Text(AUTO.to_owned()));
    }

    Err(unknown(value, &[AUTO, NONE]))
}

/// `appearance`: `none` and `base-select` take the native look off, everything else keeps it.
pub(crate) fn appearance(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    if NATIVE_LOOKS.contains(&lower.as_str()) {
        return single(wire::APPEARANCE, WireValue::Null);
    }

    if NO_LOOK.contains(&lower.as_str()) {
        return single(wire::APPEARANCE, WireValue::Text(lower));
    }

    Err(unknown(value, &[AUTO, NONE, "base-select"]))
}

/// `resize`: which way the user may drag the corner of the element.
pub(crate) fn resize(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let found = RESIZES.iter().find(|(name, _)| *name == lower);
    let Some((_, direction)) = found else {
        return Err(unknown(value, &RESIZES.map(|(name, _)| name)));
    };

    single(wire::RESIZE, WireValue::Text((*direction).to_owned()))
}

/// `frame-sizing`: the side of a web view that follows its page.
pub(crate) fn frame_sizing(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_auto = lower == AUTO;
    if is_auto {
        return single(wire::FRAME_SIZING, WireValue::Null);
    }

    let found = FRAME_SIZINGS.iter().find(|(name, _)| *name == lower);
    let Some((_, side)) = found else {
        let sides = FRAME_SIZINGS.map(|(name, _)| name);
        return Err(unknown(value, &[&[AUTO], sides.as_slice()].concat()));
    };

    single(wire::FRAME_SIZING, WireValue::Text((*side).to_owned()))
}

fn delay(value: &str) -> Result<WireValue, String> {
    let lower = value.to_lowercase();
    let is_normal = lower == NORMAL;
    if is_normal {
        return Ok(WireValue::Null);
    }

    time(&lower)
        .filter(|delay| *delay >= 0.0)
        .map(WireValue::Number)
        .ok_or_else(|| format!("\"{value}\" is not \"normal\" or a time such as 200ms"))
}

/// `interest-delay-start` and `interest-delay-end`: a time, or the IDE's own.
pub(crate) fn interest_delay_of(key: &'static str, value: &str) -> Translation {
    single(key, delay(js_trim(value))?)
}

/// `interest-delay`: the two at once; one value is both.
pub(crate) fn interest_delay(value: &str) -> Translation {
    let parts = split_value(value);
    let (start, end) = match parts.as_slice() {
        [both] => (both, both),
        [start, end] => (start, end),
        _ => return Err(format!("\"{value}\" is not one or two times")),
    };
    let mut object = JsObject::new();
    object.insert(wire::INTEREST_DELAY_START, delay(start)?);
    object.insert(wire::INTEREST_DELAY_END, delay(end)?);
    Ok(object)
}

/// `speak-as`: how a screen reader reads the words out.
pub(crate) fn speak_as(value: &str) -> Translation {
    let words: Vec<String> = split_value(value)
        .iter()
        .map(|word| word.to_lowercase())
        .collect();
    let is_normal = words.len() == 1 && words.first().is_some_and(|word| word == NORMAL);
    if is_normal {
        return single(wire::SPEAK_AS, WireValue::Null);
    }

    let is_known = words
        .iter()
        .all(|word| SPOKEN.contains(&word.as_str()) || PUNCTUATION.contains(&word.as_str()));
    let punctuations = words
        .iter()
        .filter(|word| PUNCTUATION.contains(&word.as_str()))
        .count();
    let is_usable = is_known && !words.is_empty() && punctuations <= 1;
    if is_usable {
        return single(wire::SPEAK_AS, WireValue::List(words));
    }

    Err(unknown(
        value,
        &[
            NORMAL,
            "spell-out",
            "digits",
            "literal-punctuation",
            "no-punctuation",
        ],
    ))
}

/// A property that says something about paper, extended brightness or colors an IDE never forces: nothing to send.
pub(crate) fn unseen(supported: &[&str], value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_known = supported.contains(&lower.as_str());
    if is_known {
        return Ok(JsObject::new());
    }

    Err(unknown(value, supported))
}

/// `color-scheme`: `light` or `dark` when it asks for one of them alone, `normal` when the IDE's theme decides.
pub(crate) fn color_scheme(value: &str) -> Translation {
    let written = js_trim(value).to_lowercase();
    let words: Vec<String> = split_value(&written)
        .into_iter()
        .filter(|word| word != ONLY)
        .collect();
    let has = |name: &str| words.iter().any(|word| word == name);
    let is_word = |word: &String| {
        word.chars()
            .all(|letter| letter.is_ascii_alphanumeric() || letter == '-' || letter == '_')
    };
    let is_mixed = has(NORMAL) && written != NORMAL;
    let is_malformed = words.is_empty() || is_mixed || !words.iter().all(is_word);
    if is_malformed {
        return Err(format!(
            "\"{value}\" is not \"normal\", \"light\", \"dark\" or both, with \"only\" beside them"
        ));
    }

    let scheme = match (has(LIGHT), has(DARK)) {
        (true, false) => LIGHT,
        (false, true) => DARK,
        _ => NORMAL,
    };
    single(wire::COLOR_SCHEME, WireValue::Text(scheme.to_owned()))
}

fn is_range_limit(text: &str) -> bool {
    let Some(mixed) = text
        .strip_prefix(RANGE_MIX)
        .and_then(|rest| rest.strip_suffix(')'))
    else {
        return RANGE_LIMITS.contains(&text);
    };

    top_level_arguments(mixed).into_iter().all(|part| {
        let words = split_value(part);
        let shares = words.iter().filter(|word| is_share(word)).count();
        let limits = words.iter().filter(|word| is_range_limit(word)).count();
        shares == 1 && limits == 1 && words.len() == shares + limits
    })
}

fn is_share(word: &str) -> bool {
    word.strip_suffix('%')
        .is_some_and(|amount| is_decimal(amount, false))
}

/// `dynamic-range-limit`: how bright a picture may get past white, which Swing never goes: nothing to send.
pub(crate) fn dynamic_range_limit(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    if is_range_limit(&lower) {
        return Ok(JsObject::new());
    }

    Err(unknown(value, RANGE_LIMITS))
}
