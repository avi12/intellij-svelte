//! What starts an animation in place of its element showing: `timeline-trigger`, which watches a
//! scroll timeline, and `animation-trigger`, which says what each turn of it does.

use crate::javascript::object::WireValue;
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::motion::list::{each, keyword_value, listed};
use crate::values::motion::scroll::{
    dashed_name, object, optional_name, range_pair, range_value, ranges, scope, text,
    timeline_value, RANGE_FORM,
};
use crate::values::motion::NONE;
use crate::values::value::split_value;
use crate::values::Translation;

const AUTO: &str = "auto";
const NORMAL: &str = "normal";
const ACTIONS: [&str; 8] = [
    NONE,
    "play",
    "play-once",
    "play-forwards",
    "play-backwards",
    "pause",
    "reset",
    "replay",
];
/// What happens when the trigger turns on, and when it turns off.
const MAX_ACTIONS: usize = 2;

/// `timeline-trigger-name`.
pub(crate) fn trigger_name(value: &str) -> Translation {
    each(
        wire::TIMELINE_TRIGGER_NAME,
        value,
        "none or a --name",
        optional_name,
    )
}

/// `timeline-trigger-source`.
pub(crate) fn trigger_source(value: &str) -> Translation {
    each(
        wire::TIMELINE_TRIGGER_SOURCE,
        value,
        "auto, none, a --name, scroll() or view()",
        timeline_value,
    )
}

/// `timeline-trigger-activation-range-start`.
pub(crate) fn activation_start(value: &str) -> Translation {
    each(
        wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_START,
        value,
        RANGE_FORM,
        range_value,
    )
}

/// `timeline-trigger-activation-range-end`.
pub(crate) fn activation_end(value: &str) -> Translation {
    each(
        wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_END,
        value,
        RANGE_FORM,
        range_value,
    )
}

/// `timeline-trigger-activation-range`.
pub(crate) fn activation_range(value: &str) -> Translation {
    ranges(
        [
            wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_START,
            wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_END,
        ],
        value,
        range_pair,
    )
}

// The range that keeps a trigger on may also be `auto`: the one that turns it on.
fn active_value(item: &str) -> Option<WireValue> {
    keyword_value(&[AUTO], item).or_else(|| range_value(item))
}

fn active_pair(item: &str) -> Option<(WireValue, WireValue)> {
    let words = split_value(item);
    let is_auto = |word: &String| word.eq_ignore_ascii_case(AUTO);
    match words.as_slice() {
        [only] if is_auto(only) => Some((text(AUTO), text(AUTO))),
        [first, rest @ ..] if is_auto(first) => Some((text(AUTO), active_value(&rest.join(" "))?)),
        [rest @ .., last] if is_auto(last) => Some((range_value(&rest.join(" "))?, text(AUTO))),
        _ => range_pair(item),
    }
}

/// `timeline-trigger-active-range-start`.
pub(crate) fn active_start(value: &str) -> Translation {
    each(
        wire::TIMELINE_TRIGGER_ACTIVE_RANGE_START,
        value,
        RANGE_FORM,
        active_value,
    )
}

/// `timeline-trigger-active-range-end`.
pub(crate) fn active_end(value: &str) -> Translation {
    each(
        wire::TIMELINE_TRIGGER_ACTIVE_RANGE_END,
        value,
        RANGE_FORM,
        active_value,
    )
}

/// `timeline-trigger-active-range`.
pub(crate) fn active_range(value: &str) -> Translation {
    ranges(
        [
            wire::TIMELINE_TRIGGER_ACTIVE_RANGE_START,
            wire::TIMELINE_TRIGGER_ACTIVE_RANGE_END,
        ],
        value,
        active_pair,
    )
}

struct Trigger {
    name: WireValue,
    source: WireValue,
    activation: (WireValue, WireValue),
    active: (WireValue, WireValue),
}

// `--name view() entry 100% exit 0% / entry 0% exit 100%`
fn trigger_of(item: &str) -> Option<Trigger> {
    let (front, active) = item
        .split_once('/')
        .map_or((item, None), |(front, active)| (front, Some(active)));
    let mut name = None;
    let mut source = None;
    let mut range = Vec::new();
    for word in split_value(front) {
        let as_name = optional_name(&word).filter(|_| name.is_none());
        let as_source = timeline_value(&word).filter(|_| source.is_none());
        if as_name.is_some() {
            name = as_name;
        } else if as_source.is_some() {
            source = as_source;
        } else {
            range.push(word);
        }
    }

    let activation = if range.is_empty() {
        (text(NORMAL), text(NORMAL))
    } else {
        range_pair(&range.join(" "))?
    };
    let active = active.map_or(Some((text(AUTO), text(AUTO))), active_pair)?;
    Some(Trigger {
        name: name.unwrap_or(WireValue::Null),
        source: source.unwrap_or_else(|| text(AUTO)),
        activation,
        active,
    })
}

/// `timeline-trigger`: its longhands, an item at a time.
pub(crate) fn timeline_trigger(value: &str) -> Translation {
    let mut triggers = Vec::new();
    for item in top_level_arguments(value) {
        triggers.push(trigger_of(item).ok_or_else(|| {
            format!("\"{item}\" is not \"<--name> <timeline> <range> [/ <range>]\"")
        })?);
    }

    let column = |read: fn(&Trigger) -> &WireValue| {
        listed(
            triggers
                .iter()
                .map(|trigger| read(trigger).clone())
                .collect(),
        )
    };
    Ok(object(vec![
        (wire::TIMELINE_TRIGGER_NAME, column(|trigger| &trigger.name)),
        (
            wire::TIMELINE_TRIGGER_SOURCE,
            column(|trigger| &trigger.source),
        ),
        (
            wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_START,
            column(|trigger| &trigger.activation.0),
        ),
        (
            wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_END,
            column(|trigger| &trigger.activation.1),
        ),
        (
            wire::TIMELINE_TRIGGER_ACTIVE_RANGE_START,
            column(|trigger| &trigger.active.0),
        ),
        (
            wire::TIMELINE_TRIGGER_ACTIVE_RANGE_END,
            column(|trigger| &trigger.active.1),
        ),
    ]))
}

/// `trigger-scope`.
pub(crate) fn trigger_scope(value: &str) -> Translation {
    scope(wire::TRIGGER_SCOPE, value)
}

// `--name play-forwards play-backwards --other play`
fn triggers_value(item: &str) -> Option<WireValue> {
    if item.eq_ignore_ascii_case(NONE) {
        return Some(WireValue::Null);
    }

    let mut found: Vec<(WireValue, Vec<WireValue>)> = Vec::new();
    for word in split_value(item) {
        if let Some(name) = dashed_name(&word) {
            found.push((name, Vec::new()));
            continue;
        }

        let action = keyword_value(&ACTIONS, &word)?;
        found.last_mut()?.1.push(action);
    }

    let is_complete = found
        .iter()
        .all(|(_, actions)| (1..=MAX_ACTIONS).contains(&actions.len()));
    if !is_complete {
        return None;
    }

    let triggers = found
        .into_iter()
        .map(|(name, actions)| {
            WireValue::Object(object(vec![
                ("name", name),
                ("actions", WireValue::Array(actions)),
            ]))
        })
        .collect();
    Some(WireValue::Object(object(vec![(
        "triggers",
        WireValue::Array(triggers),
    )])))
}

/// `animation-trigger`.
pub(crate) fn animation_trigger(value: &str) -> Translation {
    each(
        wire::ANIMATION_TRIGGER,
        value,
        "none, or --names each with one or two of play, play-once, play-forwards, play-backwards, pause, reset, replay and none",
        triggers_value,
    )
}
