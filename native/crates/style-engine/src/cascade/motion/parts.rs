//! A pseudo-element moves by what its own rules say: its keys are named by the part they are of
//! (`parts.before.color`), so one timing on the host runs the element and its parts.

use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire as keys;
use crate::values::motion::movable::is_timing_key;

/// The `transition-*` and `animation-*` keys of one part.
pub(crate) struct PartMotion {
    pub(crate) part: String,
    pub(crate) keys: JsObject,
}

/// The name of a key of a part.
pub(crate) fn key_within(part: &str, key: &str) -> String {
    format!("{}.{part}.{key}", keys::PARTS)
}

/// Takes what says how each part moves out of the `parts` of a style.
pub(crate) fn taken_from(wire: &mut JsObject) -> Vec<PartMotion> {
    let Some(WireValue::Object(parts)) = wire.get(keys::PARTS) else {
        return Vec::new();
    };
    let mut found = Vec::new();
    let mut still = JsObject::new();
    for (part, style) in parts.iter() {
        let WireValue::Object(style) = style else {
            continue;
        };
        let mut timing = JsObject::new();
        let mut kept = JsObject::new();
        for (key, value) in style.iter() {
            let side = if is_timing_key(key) {
                &mut timing
            } else {
                &mut kept
            };
            side.insert(key.clone(), value.clone());
        }

        if !kept.is_empty() {
            still.insert(part.clone(), WireValue::Object(kept));
        }

        if !timing.is_empty() {
            found.push(PartMotion {
                part: part.to_string(),
                keys: timing,
            });
        }
    }

    if found.is_empty() {
        return found;
    }

    if still.is_empty() {
        wire.remove(keys::PARTS);
    } else {
        wire.insert(keys::PARTS, WireValue::Object(still));
    }

    found
}

/// The steps of an animation of a part, its style keys named by the part.
pub(crate) fn steps_within(part: &str, steps: &JsObject) -> JsObject {
    let mut named = JsObject::new();
    for (place, step) in steps.iter() {
        let WireValue::Object(step) = step else {
            continue;
        };
        let mut renamed = JsObject::new();
        for (key, value) in step.iter() {
            let is_of_step =
                is_timing_key(key) || matches!(key.as_ref(), keys::PATHS | keys::PARTS);
            match value {
                WireValue::List(colors) if key == keys::OKLAB_COLORS => {
                    let colors = colors.iter().map(|color| key_within(part, color)).collect();
                    renamed.insert(key.clone(), WireValue::List(colors));
                }
                _ if is_of_step => renamed.insert(key.clone(), value.clone()),
                _ => renamed.insert(key_within(part, key), value.clone()),
            }
        }

        named.insert(place.clone(), WireValue::Object(renamed));
    }

    named
}
