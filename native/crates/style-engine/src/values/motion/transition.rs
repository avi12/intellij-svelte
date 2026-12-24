//! `transition` and its longhands, and the lines the host reads: one per moved key.

use crate::javascript::number::{format_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::engine;
use crate::values::motion::list::{cycled, each, keyword_in, keyword_value, listed, members_of};
use crate::values::motion::timing::{default_easing, easing, milliseconds};
use crate::values::motion::NONE;
use crate::values::properties::{property_of, unsupported_reason};
use crate::values::value::split_value;
use crate::values::Translation;

/// Every property, and the key of a line that moves them all.
pub(crate) const ALL: &str = "all";
const CUSTOM_PREFIX: &str = "--";
const NORMAL: &str = "normal";
const ALLOW_DISCRETE: &str = "allow-discrete";
const BEHAVIORS: [&str; 2] = [NORMAL, ALLOW_DISCRETE];

fn easing_value(text: &str) -> Option<WireValue> {
    easing(text).map(WireValue::List)
}

fn duration_value(text: &str) -> Option<WireValue> {
    milliseconds(text)
        .filter(|time| *time >= 0.0)
        .map(WireValue::Number)
}

// The name of a property that can be listed: lower case, but for a custom one.
fn property_name(text: &str) -> Result<String, String> {
    if text.starts_with(CUSTOM_PREFIX) {
        return Ok(text.to_owned());
    }

    let lower = text.to_lowercase();
    let is_known = lower == ALL || property_of(&lower).is_some();
    if is_known {
        Ok(lower)
    } else {
        Err(unsupported_reason(&lower))
    }
}

/// `transition-property`.
pub(crate) fn transition_property(value: &str) -> Translation {
    let mut names = Vec::new();
    let is_none = js_trim(value).eq_ignore_ascii_case(NONE);
    if js_trim(value).is_empty() {
        return Err("a list of property names, \"all\" or \"none\"".to_owned());
    }

    if is_none {
        names.push(WireValue::Text(NONE.to_owned()));
    } else {
        for item in top_level_arguments(value) {
            names.push(WireValue::Text(property_name(item)?));
        }
    }

    let mut object = JsObject::new();
    object.insert(engine::TRANSITION_PROPERTY, listed(names));
    Ok(object)
}

/// `transition-duration`.
pub(crate) fn transition_duration(value: &str) -> Translation {
    each(
        engine::TRANSITION_DURATION,
        value,
        "a time of zero or more",
        duration_value,
    )
}

/// `transition-delay`.
pub(crate) fn transition_delay(value: &str) -> Translation {
    each(engine::TRANSITION_DELAY, value, "a time", |item| {
        milliseconds(item).map(WireValue::Number)
    })
}

/// `transition-timing-function`.
pub(crate) fn transition_easing(value: &str) -> Translation {
    each(
        engine::TRANSITION_EASING,
        value,
        "an easing function",
        easing_value,
    )
}

/// `transition-behavior`.
pub(crate) fn transition_behavior(value: &str) -> Translation {
    each(
        engine::TRANSITION_BEHAVIOR,
        value,
        "normal or allow-discrete",
        |item| keyword_value(&BEHAVIORS, item),
    )
}

/// `will-change`: a hint about what will move, which nothing here needs.
pub(crate) fn will_change(value: &str) -> Translation {
    let is_names = top_level_arguments(value).iter().all(|name| {
        !name.is_empty()
            && name
                .chars()
                .all(|character| character.is_alphanumeric() || matches!(character, '-' | '_'))
    });
    if is_names {
        Ok(JsObject::new())
    } else {
        Err(format!(
            "\"{value}\" is not auto, scroll-position, contents or the names of properties"
        ))
    }
}

#[derive(Default)]
struct Single {
    property: Option<String>,
    duration: Option<f64>,
    delay: Option<f64>,
    easing: Option<Vec<String>>,
    behavior: Option<&'static str>,
}

fn read_single(item: &str) -> Result<Single, String> {
    let mut single = Single::default();
    for part in split_value(item) {
        if let Some(time) = milliseconds(&part) {
            let is_duration = single.duration.is_none() && time >= 0.0;
            let is_delay = single.duration.is_some() && single.delay.is_none();
            if is_duration {
                single.duration = Some(time);
            } else if is_delay {
                single.delay = Some(time);
            } else {
                return Err(format!("\"{part}\" is not a duration and then a delay"));
            }
        } else if let Some(found) = easing(&part).filter(|_| single.easing.is_none()) {
            single.easing = Some(found);
        } else if let Some(found) =
            keyword_in(&BEHAVIORS, &part).filter(|_| single.behavior.is_none())
        {
            single.behavior = Some(found);
        } else if single.property.is_none() {
            single.property = Some(property_name(&part)?);
        } else {
            return Err(format!("\"{part}\" is not a time or an easing"));
        }
    }

    Ok(single)
}

/// `transition`: its longhands, an item at a time.
pub(crate) fn transition(value: &str) -> Translation {
    let is_none = js_trim(value).eq_ignore_ascii_case(NONE);
    let items = if is_none {
        Vec::new()
    } else {
        top_level_arguments(value)
    };
    let mut singles = Vec::new();
    for item in items {
        let single = read_single(item).map_err(|reason| {
            format!("\"{item}\" is not \"<property> <time> [easing] [delay]\": {reason}")
        })?;
        singles.push(single);
    }

    let column =
        |read: fn(&Single) -> WireValue| listed(singles.iter().map(read).collect::<Vec<_>>());
    let property = if is_none {
        WireValue::Text(NONE.to_owned())
    } else {
        column(|single| WireValue::Text(single.property.clone().unwrap_or_else(|| ALL.to_owned())))
    };
    let mut object = JsObject::new();
    object.insert(engine::TRANSITION_PROPERTY, property);
    object.insert(
        engine::TRANSITION_DURATION,
        column(|single| WireValue::Number(single.duration.unwrap_or(0.0))),
    );
    object.insert(
        engine::TRANSITION_EASING,
        column(|single| WireValue::List(single.easing.clone().unwrap_or_else(default_easing))),
    );
    object.insert(
        engine::TRANSITION_DELAY,
        column(|single| WireValue::Number(single.delay.unwrap_or(0.0))),
    );
    object.insert(
        engine::TRANSITION_BEHAVIOR,
        column(|single| WireValue::Text(single.behavior.unwrap_or(NORMAL).to_owned())),
    );
    Ok(object)
}

fn number_at(value: Option<&WireValue>, index: usize) -> f64 {
    match cycled(value, index) {
        Some(WireValue::Number(number)) => *number,
        _ => 0.0,
    }
}

/// How one listed property moves.
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Movement {
    /// The property, `all`, or a custom property.
    pub(crate) property: String,
    timing: String,
}

impl Movement {
    /// The line that moves a style key this way: `key duration easing delay [allow-discrete]`.
    pub(crate) fn line(&self, key: &str) -> String {
        format!("{key} {}", self.timing)
    }
}

/// What the transition keys of an element list, in order; nothing when nothing would take time.
pub(crate) fn movements(keys: &JsObject) -> Vec<Movement> {
    let all = WireValue::Text(ALL.to_owned());
    let properties = keys.get(engine::TRANSITION_PROPERTY).unwrap_or(&all);
    let durations = keys.get(engine::TRANSITION_DURATION);
    let delays = keys.get(engine::TRANSITION_DELAY);
    let easings = keys.get(engine::TRANSITION_EASING);
    let behaviors = keys.get(engine::TRANSITION_BEHAVIOR);
    let mut is_moving = false;
    let mut found = Vec::new();
    for (i_property, property) in members_of(properties).iter().enumerate() {
        let WireValue::Text(property) = property else {
            continue;
        };
        let is_none = property == NONE;
        if is_none {
            continue;
        }

        let duration = number_at(durations, i_property);
        let delay = number_at(delays, i_property);
        is_moving |= duration + delay > 0.0;
        let easing = match cycled(easings, i_property) {
            Some(WireValue::List(words)) => words.join(" "),
            _ => default_easing().join(" "),
        };
        let behavior = match cycled(behaviors, i_property) {
            Some(WireValue::Text(behavior)) if behavior == ALLOW_DISCRETE => " allow-discrete",
            _ => "",
        };
        found.push(Movement {
            property: property.clone(),
            timing: format!(
                "{} {easing} {}{behavior}",
                format_number(duration),
                format_number(delay)
            ),
        });
    }

    if is_moving {
        found
    } else {
        Vec::new()
    }
}
