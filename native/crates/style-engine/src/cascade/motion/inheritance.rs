//! What a moving element takes along below it: a child has its parent's color while that color is on
//! its way, and reads its parent's custom properties at every moment of theirs.

use std::sync::Arc;

use crate::cascade::motion::custom::{derived_steps, CustomFrame, Level};
use crate::cascade::motion::facts::Facts;
use crate::cascade::motion::keyframes::{step_at, Steps, Target};
use crate::cascade::motion::parts::key_within;
use crate::cascade::motion::Scene;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire as keys;
use crate::values::motion::movable::{is_movable, movable_keys};
use crate::values::motion::transition::{Movement, ALL};
use crate::values::properties::{inherited_keys, is_inherited_key};
use crate::values::property_of;

const CUSTOM_PREFIX: &str = "--";
/// What a step says of itself, beside the style keys.
const STEP_KEYS: [&str; 2] = [keys::ANIMATION_EASING, keys::ANIMATION_COMPOSITION];

/// What moves of an element that its children take from it.
#[derive(Debug, Clone, Default)]
pub struct Inheritance {
    pub(crate) animations: Vec<Arc<PassedAnimation>>,
    pub(crate) movements: Vec<Movement>,
}

/// An animation of a box above, as far as its children take part in it.
#[derive(Debug, Clone)]
pub(crate) struct PassedAnimation {
    /// How it runs: its share of each `animation-*` list.
    columns: JsObject,
    /// The inherited keys of its steps.
    steps: JsObject,
    custom: Vec<CustomFrame>,
}

impl PassedAnimation {
    /// What children take of an animation, `None` when that is nothing.
    pub(crate) fn new(columns: &JsObject, steps: &Steps, scene: &Scene<'_>) -> Option<Self> {
        let mut taken = JsObject::new();
        for (place, step) in steps.written.iter() {
            let WireValue::Object(step) = step else {
                continue;
            };
            if step.iter().any(|(key, _)| is_inherited_key(key)) {
                let mut kept = step.clone();
                kept.retain(|key, _| is_inherited_key(key) || STEP_KEYS.contains(&key));
                taken.insert(place.clone(), WireValue::Object(kept));
            }
        }

        let mut custom = steps.custom.clone();
        for frame in &mut custom {
            frame.custom.retain(|name, _| scene.is_passed_on(name));
        }

        custom.retain(|frame| !frame.custom.is_empty());
        let is_empty = taken.is_empty() && custom.is_empty();
        (!is_empty).then(|| Self {
            columns: columns.clone(),
            steps: taken,
            custom,
        })
    }

    /// The animation a child runs with it, `None` when it moves nothing of the child.
    pub(crate) fn columns_on(
        &self,
        wire: &JsObject,
        scene: &Scene<'_>,
        facts: &Facts,
    ) -> Option<JsObject> {
        let mut steps = derived_steps(
            Target { wire, part: None },
            scene,
            facts,
            &self.custom,
            Level::Above,
        );
        for (place, taken) in self.steps.iter() {
            let WireValue::Object(taken) = taken else {
                continue;
            };
            let is_taking = taken
                .iter()
                .any(|(key, _)| is_inherited_key(key) && !facts.is_set(key));
            if !is_taking {
                continue;
            }

            let mut step = step_at(&steps, place);
            for (key, value) in taken.iter() {
                if !facts.is_set(key) {
                    step.insert(key.clone(), value.clone());
                }
            }

            steps.insert(place.clone(), WireValue::Object(step));
        }

        if steps.is_empty() {
            return None;
        }

        let mut columns = self.columns.clone();
        columns.insert(keys::KEYFRAMES, WireValue::Object(steps));
        Some(columns)
    }
}

// A custom property moves only when `@property` says what its values are.
fn is_typed(name: &str, scene: &Scene<'_>) -> bool {
    scene.input.rules.registered().contains_key(name)
}

/// The lines of one movement of the element itself, or of a part of it.
pub(crate) fn lines_of(
    movement: &Movement,
    part: Option<&str>,
    scene: &Scene<'_>,
    facts: &Facts,
) -> Vec<String> {
    let property = movement.property.as_str();
    let is_all = property == ALL;
    let is_custom = property.starts_with(CUSTOM_PREFIX);
    let moved = if is_all {
        vec![ALL]
    } else if !is_custom {
        property_of(property).map_or_else(Vec::new, movable_keys)
    } else if is_typed(property, scene) {
        facts.keys_moved_by(property)
    } else {
        Vec::new()
    };
    moved
        .into_iter()
        .map(|key| match part {
            Some(part) => movement.line(&key_within(part, key)),
            None => movement.line(key),
        })
        .collect()
}

/// The line of a movement of a box above: the keys the element takes from it, and those that read a
/// custom property it moves.
pub(crate) fn taken_line(movement: &Movement, scene: &Scene<'_>, facts: &Facts) -> Option<String> {
    let property = movement.property.as_str();
    let is_all = property == ALL;
    let mut taken: Vec<&str> = if is_all {
        inherited_keys().to_vec()
    } else {
        property_of(property).map_or_else(Vec::new, movable_keys)
    };
    taken.retain(|key| is_inherited_key(key) && is_movable(key) && !facts.is_set(key));
    let mut names: Vec<&String> = scene
        .input
        .rules
        .registered()
        .keys()
        .filter(|name| is_all || **name == property)
        .filter(|name| scene.is_passed_on(name))
        .collect();
    names.sort_unstable();
    taken.extend(names.into_iter().flat_map(|name| facts.keys_moved_by(name)));
    (!taken.is_empty()).then(|| movement.line(&taken.join(",")))
}

/// The registered custom properties a transition of the element or of a box above it moves.
pub(crate) fn moved_customs<'a>(
    above: &[Movement],
    own: &[Movement],
    scene: &'a Scene<'_>,
) -> Vec<&'a String> {
    let registered = scene.input.rules.registered();
    registered
        .keys()
        .filter(|name| {
            let is_moved_by =
                |movement: &Movement| movement.property == ALL || movement.property == **name;
            let is_taken = scene.is_passed_on(name) && above.iter().any(is_moved_by);
            is_taken || own.iter().any(is_moved_by)
        })
        .collect()
}

/// What the children of an element take of its movements and of those above it; a later one of the
/// same property wins, and `all` over every one before.
pub(crate) fn passed_movements(
    above: &[Movement],
    own: Vec<Movement>,
    scene: &Scene<'_>,
) -> Vec<Movement> {
    let mut passed = above.to_vec();
    for movement in own {
        let is_all = movement.property == ALL;
        let is_custom =
            is_typed(&movement.property, scene) && scene.is_passed_on(&movement.property);
        let is_inherited =
            property_of(&movement.property).is_some_and(|property| property.is_inherited);
        if is_all {
            passed.clear();
        }

        let is_taken = is_all || is_custom || is_inherited;
        if is_taken {
            passed.retain(|earlier| earlier.property != movement.property);
            passed.push(movement);
        }
    }

    passed
}
