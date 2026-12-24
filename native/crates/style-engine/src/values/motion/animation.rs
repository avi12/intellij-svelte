//! `animation` and its longhands: each a list, an item per animation.

use crate::javascript::number::is_decimal;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::{engine, wire};
use crate::values::motion::list::{each, keyword_value, listed};
use crate::values::motion::timing::{default_easing, easing, milliseconds};
use crate::values::motion::NONE;
use crate::values::properties::wide::WideKeyword;
use crate::values::value::split_value;
use crate::values::Translation;

const INFINITE: &str = "infinite";
const AUTO: &str = "auto";
const NORMAL: &str = "normal";
const ONCE: &str = "1";
const RUNNING: &str = "running";
const DIRECTIONS: [&str; 4] = [NORMAL, "reverse", "alternate", "alternate-reverse"];
const FILLS: [&str; 4] = [NONE, "forwards", "backwards", "both"];
const PLAY_STATES: [&str; 2] = [RUNNING, "paused"];
const COMPOSITIONS: [&str; 3] = ["replace", "add", "accumulate"];

/// What `animation` puts back to its initial value without naming it.
pub(crate) const ANIMATION_RESETS: &[&str] = &[
    wire::ANIMATION_PLAY_STATE,
    wire::ANIMATION_COMPOSITION,
    wire::ANIMATION_TIMELINE,
    wire::ANIMATION_RANGE_START,
    wire::ANIMATION_RANGE_END,
    wire::ANIMATION_TRIGGER,
];

fn text(value: &str) -> WireValue {
    WireValue::Text(value.to_owned())
}

fn is_name(name: &str) -> bool {
    let mut characters = name.chars();
    let is_start = |character: char| {
        character.is_ascii_alphabetic() || character == '_' || !character.is_ascii()
    };
    let is_started = match characters.next() {
        Some('-') => name
            .chars()
            .nth(1)
            .is_some_and(|next| is_start(next) || next == '-'),
        Some(first) => is_start(first),
        None => false,
    };
    let is_reserved = WideKeyword::of_value(name).is_some();
    is_started
        && !is_reserved
        && characters
            .all(|character| is_start(character) || character.is_ascii_digit() || character == '-')
}

// A `@keyframes` name, an identifier or a string; `none` is no animation.
fn name_value(written: &str) -> Option<WireValue> {
    let quoted = ['"', '\''].iter().find_map(|quote| {
        written
            .strip_prefix(*quote)?
            .strip_suffix(*quote)
            .filter(|inner| !inner.is_empty())
    });
    if let Some(name) = quoted {
        return Some(text(name));
    }

    if written.eq_ignore_ascii_case(NONE) {
        return Some(WireValue::Null);
    }

    is_name(written).then(|| text(written))
}

fn duration_value(written: &str) -> Option<WireValue> {
    if written.eq_ignore_ascii_case(AUTO) {
        return Some(text(AUTO));
    }

    milliseconds(written)
        .filter(|time| *time >= 0.0)
        .map(WireValue::Number)
}

fn count_value(written: &str) -> Option<WireValue> {
    if written.eq_ignore_ascii_case(INFINITE) {
        return Some(text(INFINITE));
    }

    is_decimal(written, false).then(|| text(written))
}

/// `animation-name`.
pub(crate) fn animation_name(value: &str) -> Translation {
    each(engine::ANIMATION_NAME, value, "a name", name_value)
}

/// `animation-duration`.
pub(crate) fn animation_duration(value: &str) -> Translation {
    each(
        wire::ANIMATION_DURATION,
        value,
        "auto or a time of zero or more",
        duration_value,
    )
}

/// `animation-delay`.
pub(crate) fn animation_delay(value: &str) -> Translation {
    each(wire::ANIMATION_DELAY, value, "a time", |item| {
        milliseconds(item).map(WireValue::Number)
    })
}

/// `animation-timing-function`.
pub(crate) fn animation_easing(value: &str) -> Translation {
    each(
        wire::ANIMATION_EASING,
        value,
        "an easing function",
        |item| easing(item).map(WireValue::List),
    )
}

/// `animation-iteration-count`.
pub(crate) fn animation_iterations(value: &str) -> Translation {
    each(
        wire::ANIMATION_ITERATIONS,
        value,
        "a count of zero or more, or infinite",
        count_value,
    )
}

fn keywords(key: &'static str, list: &[&'static str], value: &str) -> Translation {
    each(key, value, &list.join(", "), |item| {
        keyword_value(list, item)
    })
}

/// `animation-direction`.
pub(crate) fn animation_direction(value: &str) -> Translation {
    keywords(wire::ANIMATION_DIRECTION, &DIRECTIONS, value)
}

/// `animation-fill-mode`.
pub(crate) fn animation_fill(value: &str) -> Translation {
    keywords(wire::ANIMATION_FILL, &FILLS, value)
}

/// `animation-play-state`.
pub(crate) fn animation_play_state(value: &str) -> Translation {
    keywords(wire::ANIMATION_PLAY_STATE, &PLAY_STATES, value)
}

/// `animation-composition`.
pub(crate) fn animation_composition(value: &str) -> Translation {
    keywords(wire::ANIMATION_COMPOSITION, &COMPOSITIONS, value)
}

#[derive(Default)]
struct Single {
    name: Option<WireValue>,
    duration: Option<WireValue>,
    delay: Option<WireValue>,
    easing: Option<WireValue>,
    iterations: Option<WireValue>,
    direction: Option<WireValue>,
    fill: Option<WireValue>,
    play_state: Option<WireValue>,
}

impl Single {
    // The first part of the item that is still open and takes the word, as the grammar tries them.
    fn take(&mut self, word: &str) -> bool {
        let time = |word: &str| milliseconds(word).map(WireValue::Number);
        let slots: [(&mut Option<WireValue>, Option<WireValue>); 8] = [
            (&mut self.duration, duration_value(word)),
            (&mut self.delay, time(word)),
            (&mut self.easing, easing(word).map(WireValue::List)),
            (&mut self.iterations, count_value(word)),
            (&mut self.direction, keyword_value(&DIRECTIONS, word)),
            (&mut self.fill, keyword_value(&FILLS, word)),
            (&mut self.play_state, keyword_value(&PLAY_STATES, word)),
            (&mut self.name, name_value(word)),
        ];
        for (slot, read) in slots {
            let is_taken = slot.is_none() && read.is_some();
            if is_taken {
                *slot = read;
                return true;
            }
        }

        false
    }
}

fn read_single(item: &str) -> Result<Single, String> {
    let mut single = Single::default();
    for word in split_value(item) {
        if !single.take(&word) {
            return Err(format!(
                "\"{word}\" is not a name, a time, an easing, a count, a direction, a fill or a play state"
            ));
        }
    }

    Ok(single)
}

/// `animation`: its longhands, an item at a time.
pub(crate) fn animation(value: &str) -> Translation {
    let mut singles = Vec::new();
    for item in top_level_arguments(value) {
        singles.push(read_single(item)?);
    }

    let column = |read: fn(&Single) -> Option<WireValue>, initial: WireValue| {
        let values = singles
            .iter()
            .map(|single| read(single).unwrap_or_else(|| initial.clone()));
        listed(values.collect())
    };
    let mut object = JsObject::new();
    object.insert(
        engine::ANIMATION_NAME,
        column(|single| single.name.clone(), WireValue::Null),
    );
    object.insert(
        wire::ANIMATION_DURATION,
        column(|single| single.duration.clone(), WireValue::Number(0.0)),
    );
    object.insert(
        wire::ANIMATION_DELAY,
        column(|single| single.delay.clone(), WireValue::Number(0.0)),
    );
    object.insert(
        wire::ANIMATION_EASING,
        column(
            |single| single.easing.clone(),
            WireValue::List(default_easing()),
        ),
    );
    object.insert(
        wire::ANIMATION_ITERATIONS,
        column(|single| single.iterations.clone(), text(ONCE)),
    );
    object.insert(
        wire::ANIMATION_DIRECTION,
        column(|single| single.direction.clone(), text(NORMAL)),
    );
    object.insert(
        wire::ANIMATION_FILL,
        column(|single| single.fill.clone(), text(NONE)),
    );
    let has_play_state = singles.iter().any(|single| single.play_state.is_some());
    if has_play_state {
        object.insert(
            wire::ANIMATION_PLAY_STATE,
            column(|single| single.play_state.clone(), text(RUNNING)),
        );
    }

    Ok(object)
}
