//! Custom properties in motion. The host knows none, so what reads one moves in its place: the
//! element is styled at each value on the way, and what changed is what its keyframes hold.

use std::collections::HashMap;

use crate::cascade::motion::facts::Facts;
use crate::cascade::motion::keyframes::{place_of, step_at, Target};
use crate::cascade::motion::Scene;
use crate::cascade::variables::with_variables;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire as keys;
use crate::values::motion::movable::{is_on_line, mix_custom};

const START: f64 = 0.0;
const END: f64 = 100.0;
const HALF: f64 = 0.5;
/// The shares of the way between two steps at which a value that does not go straight is taken.
const SAMPLES: [f64; 7] = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];

/// Where the custom properties that move belong.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Level {
    /// The element's own animation sets them, over what its rules say.
    Own,
    /// A box above does, so what its rules say comes first.
    Above,
}

/// The custom properties one step sets.
#[derive(Debug, Clone)]
pub(crate) struct CustomFrame {
    pub(crate) offset: f64,
    pub(crate) range: Option<String>,
    pub(crate) custom: HashMap<String, String>,
}

fn is_same(left: f64, right: f64) -> bool {
    left.total_cmp(&right).is_eq()
}

/// The values of custom properties at any moment between the steps that set them.
pub(crate) struct CustomFrames<'a> {
    points: HashMap<&'a str, Vec<(f64, &'a str)>>,
    scene: &'a Scene<'a>,
}

impl<'a> CustomFrames<'a> {
    pub(crate) fn new(frames: &'a [CustomFrame], scene: &'a Scene<'a>) -> Self {
        let mut points: HashMap<&str, Vec<(f64, &str)>> = HashMap::new();
        for frame in frames {
            for (name, value) in &frame.custom {
                points.entry(name).or_default().push((frame.offset, value));
            }
        }

        // Where no step holds an end, the property is what it is without the animation
        for (name, values) in &mut points {
            let Some(base) = scene.custom.get(*name) else {
                continue;
            };
            let has_start = values.iter().any(|(offset, _)| is_same(*offset, START));
            if !has_start {
                values.insert(0, (START, base));
            }

            let has_end = values.iter().any(|(offset, _)| is_same(*offset, END));
            if !has_end {
                values.push((END, base));
            }
        }

        Self { points, scene }
    }

    fn value_at(&self, name: &str, offset: f64) -> Option<String> {
        let points = self.points.get(name)?;
        let before = points.iter().rfind(|(place, _)| *place <= offset);
        let after = points.iter().find(|(place, _)| *place >= offset);
        let (Some((start, from)), Some((end, to))) = (before, after) else {
            return before.or(after).map(|(_, value)| (*value).to_owned());
        };
        let span = end - start;
        let is_there = span <= 0.0;
        if is_there {
            return Some((*to).to_owned());
        }

        let registered = self.scene.input.rules.registered().get(name);
        Some(mix_custom(registered, from, to, (offset - start) / span))
    }

    /// Every custom property at an offset.
    pub(crate) fn values_at(&self, offset: f64) -> HashMap<String, String> {
        self.points
            .keys()
            .filter_map(|name| Some(((*name).to_owned(), self.value_at(name, offset)?)))
            .collect()
    }

    // The offsets at which one of the names is set, the ends included.
    fn offsets_of(&self, names: &[&str]) -> Vec<f64> {
        let mut offsets: Vec<f64> = names
            .iter()
            .filter_map(|name| self.points.get(name))
            .flatten()
            .map(|(offset, _)| *offset)
            .collect();
        offsets.sort_by(f64::total_cmp);
        offsets.dedup();
        offsets
    }

    fn is_typed(&self, name: &str) -> bool {
        self.scene.input.rules.registered().contains_key(name)
    }
}

/// The element's style at each moment that was asked for, worked out once.
struct Moments<'a> {
    track: CustomFrames<'a>,
    level: Level,
    known: Vec<(f64, JsObject)>,
}

impl Moments<'_> {
    fn value(&mut self, offset: f64, key: &str) -> WireValue {
        let found = self
            .known
            .iter()
            .position(|(moment, _)| is_same(*moment, offset));
        let i_known = found.unwrap_or_else(|| {
            let style = (self.track.scene.restyle)(&self.track.values_at(offset), self.level);
            self.known.push((offset, style));
            self.known.len() - 1
        });
        self.known
            .get(i_known)
            .and_then(|(_, style)| style.get(key))
            .cloned()
            .unwrap_or(WireValue::Null)
    }

    // What a key goes through between two steps when that is no straight line: shares of the way
    // and the value at each.
    fn path(
        &mut self,
        key: &str,
        (start, end): (f64, f64),
        is_flipping: bool,
    ) -> Option<WireValue> {
        let (from, to) = (self.value(start, key), self.value(end, key));
        let point =
            |share: f64, value: WireValue| WireValue::Array(vec![WireValue::Number(share), value]);
        if is_flipping {
            let is_changing = from != to;
            return is_changing.then(|| WireValue::Array(vec![point(HALF, from), point(HALF, to)]));
        }

        let mut is_straight = true;
        let mut points = Vec::new();
        for share in SAMPLES {
            let found = self.value(start + (end - start) * share, key);
            is_straight &= is_on_line(&from, &found, &to, share);
            points.push(point(share, found));
        }

        (!is_straight).then_some(WireValue::Array(points))
    }
}

fn path_of(key: &'static str, path: WireValue) -> WireValue {
    let mut paths = JsObject::new();
    paths.insert(key, path);
    WireValue::Object(paths)
}

// Adds what one key says at each place to the steps, the paths of all keys in one object.
fn merge(steps: &mut JsObject, moved: &JsObject) {
    for (place, found) in moved.iter() {
        let WireValue::Object(found) = found else {
            continue;
        };
        let mut step = step_at(steps, place);
        let mut paths = step_at(&step, keys::PATHS);
        paths.assign(&step_at(found, keys::PATHS));
        step.assign(found);
        if !paths.is_empty() {
            step.insert(keys::PATHS, WireValue::Object(paths));
        }

        steps.insert(place.clone(), WireValue::Object(step));
    }
}

/// What each key goes through while custom properties move from the values they had, for the keys
/// that do not go there in a straight line. `names` are the ones a transition moves.
pub(crate) fn paths_from(
    before: &HashMap<String, String>,
    target: Target<'_>,
    scene: &Scene<'_>,
    facts: &Facts,
    names: &[&String],
) -> JsObject {
    let turned: HashMap<String, String> = names
        .iter()
        .filter_map(|name| {
            let had = with_variables(before.get(*name)?, before)?;
            let has = with_variables(scene.custom.get(*name)?, scene.custom)?;
            (had != has).then(|| ((*name).clone(), had))
        })
        .collect();
    if turned.is_empty() {
        return JsObject::new();
    }

    let start = CustomFrame {
        offset: START,
        range: None,
        custom: turned,
    };
    let steps = derived_steps(target, scene, facts, &[start], Level::Own);
    step_at(&step_at(&steps, &place_of(None, START)), keys::PATHS)
}

fn range_at(frames: &[CustomFrame], offset: f64) -> Option<&str> {
    frames
        .iter()
        .find(|frame| is_same(frame.offset, offset))
        .and_then(|frame| frame.range.as_deref())
}

/// The steps of what reads the custom properties of `frames`, by their places.
pub(crate) fn derived_steps(
    target: Target<'_>,
    scene: &Scene<'_>,
    facts: &Facts,
    frames: &[CustomFrame],
    level: Level,
) -> JsObject {
    let mut steps = JsObject::new();
    let track = CustomFrames::new(frames, scene);
    let names: Vec<&str> = track.points.keys().copied().collect();
    let mut moments = Moments {
        track,
        level,
        known: Vec::new(),
    };
    for key in facts.keys_reading(&names) {
        // A part's animation moves nothing of the element itself
        let is_left_out = facts.is_important(key) || (target.part.is_some() && key != keys::PARTS);
        if is_left_out {
            continue;
        }

        let read: Vec<&str> = names
            .iter()
            .copied()
            .filter(|name| facts.keys_reading(&[name]).contains(&key))
            .collect();
        let offsets = moments.track.offsets_of(&read);
        let base = target.wire.get(key).cloned().unwrap_or(WireValue::Null);
        let is_flipping = !read.iter().any(|name| moments.track.is_typed(name));
        let mut moved = JsObject::new();
        let mut is_moving = false;
        for (i_offset, offset) in offsets.iter().enumerate() {
            let value = moments.value(*offset, key);
            let path = offsets
                .get(i_offset + 1)
                .and_then(|next| moments.path(key, (*offset, *next), is_flipping));
            is_moving |= value != base || path.is_some();
            let mut step = JsObject::new();
            step.insert(key, value);
            if let Some(path) = path {
                step.insert(keys::PATHS, path_of(key, path));
            }

            moved.insert(
                place_of(range_at(frames, *offset), *offset),
                WireValue::Object(step),
            );
        }

        if is_moving {
            merge(&mut steps, &moved);
        }
    }

    steps
}
