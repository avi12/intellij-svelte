//! What of one element moves: its transitions, a line per style key, and its animations with their
//! keyframes, those a custom property of a box above it brings included.

pub(crate) mod custom;
mod facts;
mod inheritance;
mod keyframes;
mod parts;

use std::collections::HashMap;
use std::sync::Arc;

use crate::cascade::matching::Match;
use crate::cascade::Input;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::{engine, wire as keys};
use crate::values::motion::list::{cycled, listed, members_of};
use crate::values::motion::transition::movements;
use crate::values::units::Units;
use custom::{paths_from, Level};
use facts::Facts;
use inheritance::{lines_of, moved_customs, passed_movements, taken_line, PassedAnimation};
use keyframes::{steps_of, Steps, Target};
use parts::{steps_within, taken_from, PartMotion};

pub use inheritance::Inheritance;

/// What each animation has one of.
const COLUMNS: [&str; 14] = [
    keys::ANIMATION_DURATION,
    keys::ANIMATION_DELAY,
    keys::ANIMATION_EASING,
    keys::ANIMATION_ITERATIONS,
    keys::ANIMATION_DIRECTION,
    keys::ANIMATION_FILL,
    keys::ANIMATION_PLAY_STATE,
    keys::ANIMATION_COMPOSITION,
    keys::ANIMATION_TIMELINE,
    keys::ANIMATION_RANGE_START,
    keys::ANIMATION_RANGE_END,
    keys::ANIMATION_TRIGGER,
    keys::ANIMATION_NAMES,
    keys::KEYFRAMES,
];

/// One element while its motion is worked out.
pub(crate) struct Scene<'a> {
    pub(crate) input: &'a Input<'a>,
    pub(crate) matches: &'a [Match<'a>],
    pub(crate) custom: &'a HashMap<String, String>,
    pub(crate) units: &'a Units,
    /// The element's text color, what `currentcolor` in a step is.
    pub(crate) current_color: Option<&'a str>,
    /// The element's style with some custom properties changed, its own or those it inherits.
    pub(crate) restyle: &'a dyn Fn(&HashMap<String, String>, Level) -> JsObject,
}

impl Scene<'_> {
    fn above(&self) -> Option<&Inheritance> {
        self.input.parent.map(|parent| &parent.motion)
    }

    fn is_passed_on(&self, name: &str) -> bool {
        self.input
            .rules
            .registered()
            .get(name)
            .is_none_or(|registered| registered.is_inherited)
    }
}

// One animation's own share of the lists.
fn columns_of(wire: &JsObject, index: usize, name: &str) -> JsObject {
    let mut columns = JsObject::new();
    for key in COLUMNS {
        if let Some(value) = cycled(wire.get(key), index) {
            columns.insert(key, value.clone());
        }
    }

    columns.insert(keys::ANIMATION_NAMES, WireValue::Text(name.to_owned()));
    columns
}

fn write_animations(wire: &mut JsObject, animations: &[JsObject]) {
    for key in COLUMNS {
        let is_said = animations.iter().any(|columns| columns.get(key).is_some());
        if !is_said {
            wire.remove(key);
            continue;
        }

        let values = animations
            .iter()
            .map(|columns| columns.get(key).cloned().unwrap_or(WireValue::Null));
        wire.insert(key, listed(values.collect()));
    }
}

fn with_steps(mut columns: JsObject, steps: JsObject) -> JsObject {
    columns.insert(keys::KEYFRAMES, WireValue::Object(steps));
    columns
}

// The animations an element or a part of it names, each as its share of the lists, and its steps.
fn named_animations(
    timing: &JsObject,
    target: Target<'_>,
    scene: &Scene<'_>,
    facts: &Facts,
    problems: &mut Vec<String>,
) -> Vec<(JsObject, Steps)> {
    let names = timing.get(engine::ANIMATION_NAME);
    names
        .into_iter()
        .flat_map(members_of)
        .enumerate()
        .filter_map(|(i_name, name)| {
            let WireValue::Text(name) = name else {
                return None;
            };
            let steps = steps_of(name, target, scene, facts, problems)?;
            Some((columns_of(timing, i_name, name), steps))
        })
        .collect()
}

fn animations(
    wire: &mut JsObject,
    parts: &[PartMotion],
    scene: &Scene<'_>,
    facts: &Facts,
    problems: &mut Vec<String>,
) -> Vec<Arc<PassedAnimation>> {
    let mut found = Vec::new();
    let mut passed = Vec::new();
    // An animation of a box above moves what this one takes from it
    let inherited: &[Arc<PassedAnimation>] = scene.above().map_or(&[], |above| &above.animations);
    for animation in inherited {
        found.extend(animation.columns_on(wire, scene, facts));
        passed.push(Arc::clone(animation));
    }

    let own = Target { wire, part: None };
    let timing = wire.clone();
    for (columns, steps) in named_animations(&timing, own, scene, facts, problems) {
        passed.extend(PassedAnimation::new(&columns, &steps, scene).map(Arc::new));
        found.push(with_steps(columns, steps.written));
    }

    for PartMotion { part, keys: timing } in parts {
        let within = Target {
            wire,
            part: Some(part),
        };
        for (columns, steps) in named_animations(timing, within, scene, facts, problems) {
            found.push(with_steps(columns, steps_within(part, &steps.written)));
        }
    }

    write_animations(wire, &found);
    passed
}

/// Writes the transitions and the animations of an element into its style, and gives what its
/// children take of them.
pub(crate) fn compose(
    wire: &mut JsObject,
    scene: &Scene<'_>,
    problems: &mut Vec<String>,
) -> Inheritance {
    let is_timed = [engine::TRANSITION_DURATION, engine::TRANSITION_DELAY]
        .iter()
        .any(|key| wire.get(key).is_some());
    let own = if is_timed {
        movements(wire)
    } else {
        Vec::new()
    };
    let is_animated = matches!(
        wire.get(engine::ANIMATION_NAME),
        Some(WireValue::Text(_) | WireValue::Array(_))
    );
    let is_carried = scene
        .above()
        .is_some_and(|above| !above.animations.is_empty() || !above.movements.is_empty());
    let parts = taken_from(wire);
    let is_still = own.is_empty() && !is_animated && !is_carried && parts.is_empty();
    if is_still {
        write_animations(wire, &[]);
        return Inheritance::default();
    }

    let facts = Facts::new(scene.matches, scene.custom);
    let above = scene.above().map_or(&[][..], |above| &above.movements);
    let taken = above
        .iter()
        .filter_map(|movement| taken_line(movement, scene, &facts));
    let own_lines = own
        .iter()
        .flat_map(|movement| lines_of(movement, None, scene, &facts));
    let part_lines = parts.iter().flat_map(|motion| {
        let moved = movements(&motion.keys);
        let lines = moved
            .iter()
            .flat_map(|movement| lines_of(movement, Some(&motion.part), scene, &facts));
        lines.collect::<Vec<_>>()
    });
    let lines: Vec<String> = taken.chain(own_lines).chain(part_lines).collect();
    if !lines.is_empty() {
        wire.insert(keys::TRANSITIONS, WireValue::List(lines));
    }

    if let Some(before) = scene.input.before {
        let names = moved_customs(above, &own, scene);
        let target = Target { wire, part: None };
        let paths = paths_from(&before.custom, target, scene, &facts, &names);
        if !paths.is_empty() {
            wire.insert(keys::TRANSITION_PATHS, WireValue::Object(paths));
        }
    }

    let movements = passed_movements(above, own, scene);
    let animations = animations(wire, &parts, scene, &facts, problems);
    let is_moving = [keys::TRANSITIONS, keys::KEYFRAMES]
        .iter()
        .any(|key| wire.get(key).is_some());
    let colors = facts.keys_beyond_srgb();
    let is_mixed_in_oklab = is_moving && !colors.is_empty();
    if is_mixed_in_oklab {
        wire.insert(keys::OKLAB_COLORS, WireValue::List(colors));
    }

    Inheritance {
        animations,
        movements,
    }
}
