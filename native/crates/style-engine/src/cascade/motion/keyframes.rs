//! The steps of the `@keyframes` rule an element's animation names.

use std::collections::HashMap;

use crate::cascade::motion::custom::{derived_steps, CustomFrame, CustomFrames, Level};
use crate::cascade::motion::facts::Facts;
use crate::cascade::motion::Scene;
use crate::cascade::readings::text_color;
use crate::cascade::substitution::Substitution;
use crate::cascade::substitution_of;
use crate::cascade::surroundings::Surroundings;
use crate::cascade::variables::{resolve_value, translate_in_range, with_variables};
use crate::javascript::number::format_number;
use crate::javascript::object::{JsObject, WireValue};
use crate::stylesheet::{Declaration, Keyframe};
use crate::values::keys::wire as keys;
use crate::values::motion::movable::{is_beyond_srgb, is_share_of, movable_keys};
use crate::values::properties::wide::{initial_of, WideKeyword};
use crate::values::property_of;
use crate::values::units::Units;

const CUSTOM_PREFIX: &str = "--";
const FONT_SIZING: [&str; 2] = ["font-size", "font"];
/// What a step says of itself, and not of the style.
const STEP_PROPERTIES: [&str; 2] = ["animation-timing-function", "animation-composition"];

type Entries = Vec<(String, WireValue)>;

/// What an animation moves: an element with the style it has, or a part of it.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Target<'a> {
    pub(crate) wire: &'a JsObject,
    pub(crate) part: Option<&'a str>,
}

/// The steps of one animation.
pub(crate) struct Steps {
    /// The style keys of each step by its place.
    pub(crate) written: JsObject,
    /// The custom properties of each step, which children read too.
    pub(crate) custom: Vec<CustomFrame>,
}

/// How a step is named: its offset, after the part of the timeline it is in.
pub(crate) fn place_of(range: Option<&str>, offset: f64) -> String {
    let offset = format_number(offset);
    match range {
        Some(range) => format!("{range} {offset}"),
        None => offset,
    }
}

/// The step at a place, a new one when none is there yet.
pub(crate) fn step_at(steps: &JsObject, place: &str) -> JsObject {
    match steps.get(place) {
        Some(WireValue::Object(found)) => found.clone(),
        _ => JsObject::new(),
    }
}

fn wide_value(keyword: WideKeyword, key: &str, scene: &Scene<'_>) -> WireValue {
    let above = scene
        .input
        .parent
        .and_then(|parent| parent.wire.get(key))
        .filter(|_| keyword == WideKeyword::Inherit);
    above
        .or_else(|| initial_of(key))
        .cloned()
        .unwrap_or(WireValue::Null)
}

// `em` in a step's `font-size` is the parent's, as it is in a rule's.
fn units_for(property: &str, scene: &Scene<'_>) -> Units {
    if !FONT_SIZING.contains(&property) {
        return *scene.units;
    }

    let above = scene
        .input
        .parent
        .and_then(|parent| parent.wire.get(keys::FONT_SIZE));
    let font_size = match above {
        Some(WireValue::Number(size)) => *size,
        _ => scene.units.root_font_size,
    };
    Units {
        font_size,
        ..*scene.units
    }
}

// A key a translation takes back out is at its initial value, but for the other unit of a size.
fn without_other_units(translation: &JsObject) -> Entries {
    let is_set = |key: &str| {
        translation
            .get(key)
            .is_some_and(|value| *value != WireValue::Null)
    };
    let written: Vec<&str> = translation.iter().map(|(key, _)| key.as_ref()).collect();
    translation
        .iter()
        .filter(|(key, _)| {
            let is_replaced = written
                .iter()
                .any(|other| is_share_of(other, &[key.as_ref()]) && is_set(other));
            is_set(key) || !(is_share_of(key, &written) || is_replaced)
        })
        .map(|(key, value)| (key.to_string(), value.clone()))
        .collect()
}

// The keys a step's declaration writes, `None` when nothing in it can move.
fn entries_of(
    declaration: &Declaration,
    scene: &Scene<'_>,
    custom: &HashMap<String, String>,
) -> Option<Entries> {
    let property = declaration.property.as_str();
    let definition = property_of(property)?;
    let units = units_for(property, scene);
    let surroundings = Surroundings::around(scene.input);
    let is_color = property == keys::COLOR;
    let inherited = scene
        .input
        .parent
        .and_then(|parent| text_color(&parent.wire));
    let current = if is_color {
        inherited.as_deref()
    } else {
        scene.current_color
    };
    let context = surroundings.context(property, &units, current);
    let substitution = Substitution {
        custom,
        ..substitution_of(scene.input, &units)
    };
    let written = substitution.expanded(&declaration.value)?;
    let resolved = resolve_value(&written, custom, &context)?;
    let movable = movable_keys(definition);
    let is_of_step = STEP_PROPERTIES.contains(&property);
    let is_fixed = movable.is_empty() && !is_of_step;
    if is_fixed {
        return None;
    }

    if let Some(keyword) = WideKeyword::of_value(&resolved) {
        let entries = movable
            .into_iter()
            .map(|key| (key.to_owned(), wide_value(keyword, key, scene)))
            .collect();
        return Some(entries);
    }

    let translate = |text: &str| definition.translate(text).ok();
    let translation = translate(&resolved)
        .or_else(|| translate_in_range(&written, custom, &context, translate))?;
    Some(without_other_units(&translation))
}

fn custom_frame(frame: &Keyframe, scene: &Scene<'_>) -> CustomFrame {
    let custom = frame
        .declarations
        .iter()
        .filter(|declaration| {
            declaration.property.starts_with(CUSTOM_PREFIX) && !declaration.is_important
        })
        .filter_map(|declaration| {
            let substitution = Substitution {
                custom: scene.custom,
                ..substitution_of(scene.input, scene.units)
            };
            let value = substitution.expanded(&declaration.value)?;
            Some((declaration.property.clone(), value.into_owned()))
        })
        .collect();
    CustomFrame {
        offset: frame.offset,
        range: frame.range.clone(),
        custom,
    }
}

// Writes what one frame declares into its step, and gives what cannot be read.
fn write_step(
    step: &mut JsObject,
    frame: &Keyframe,
    scene: &Scene<'_>,
    custom: &HashMap<String, String>,
    is_kept: impl Fn(&str) -> bool,
) -> Vec<String> {
    let mut refused = Vec::new();
    let mut beyond_srgb: Vec<String> = Vec::new();
    for declaration in &frame.declarations {
        let (property, value) = (&declaration.property, &declaration.value);
        // As on the web, an `!important` declaration of a keyframe is left out
        let is_left_out = declaration.is_important || property.starts_with(CUSTOM_PREFIX);
        if is_left_out {
            continue;
        }

        let Some(entries) = entries_of(declaration, scene, custom) else {
            refused.push(format!("{property}: {value}"));
            continue;
        };
        let is_oklab =
            with_variables(value, custom).is_some_and(|written| is_beyond_srgb(&written));
        for (key, written) in entries {
            if is_kept(&key) {
                continue;
            }

            if is_oklab {
                beyond_srgb.push(key.clone());
            }

            step.insert(key, written);
        }
    }

    if !beyond_srgb.is_empty() {
        step.insert(keys::OKLAB_COLORS, WireValue::List(beyond_srgb));
    }

    refused
}

/// The steps of the last `@keyframes` of that name, or `None` with the reason reported.
pub(crate) fn steps_of(
    name: &str,
    target: Target<'_>,
    scene: &Scene<'_>,
    facts: &Facts,
    problems: &mut Vec<String>,
) -> Option<Steps> {
    let Some(frames) = scene
        .input
        .rules
        .sheets()
        .iter()
        .rev()
        .find_map(|sheet| sheet.keyframes.get(name))
    else {
        problems.push(format!("animation: {name} names no @keyframes rule"));
        return None;
    };

    let custom: Vec<CustomFrame> = frames
        .iter()
        .map(|frame| custom_frame(frame, scene))
        .filter(|frame| !frame.custom.is_empty())
        .collect();
    let mut steps = derived_steps(target, scene, facts, &custom, Level::Own);
    let track = CustomFrames::new(&custom, scene);
    for frame in frames {
        let place = place_of(frame.range.as_deref(), frame.offset);
        let mut step = step_at(&steps, &place);
        let mut values = scene.custom.clone();
        values.extend(track.values_at(frame.offset));
        let is_kept = |key: &str| target.part.is_none() && facts.is_important(key);
        for refused in write_step(&mut step, frame, scene, &values, is_kept) {
            problems.push(format!(
                "@keyframes {name} {{ {refused} }} cannot move, or is not a value the engine reads"
            ));
        }

        steps.insert(place, WireValue::Object(step));
    }

    (!steps.is_empty()).then_some(Steps {
        written: steps,
        custom,
    })
}
