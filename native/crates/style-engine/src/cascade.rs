//! One element's style: what it inherits, what its rules say, and what the engine works out.

mod apply;
mod keyframes;
mod matching;
mod variables;

use std::collections::HashMap;
use std::sync::Arc;

use crate::environment::Environment;
use crate::javascript::object::{JsObject, WireValue};
use crate::stylesheet::Stylesheet;
use crate::tree::Tree;
use crate::values::keys::{engine, wire as keys};
use crate::values::properties::{is_engine_key, is_inherited_key};
use apply::Application;

const INLINE_SIZE: &str = "inline-size";
const HALF: f64 = 0.5;
const ANIMATION_PREFIX: &str = "animation";

/// An element that declares `container-type`: what `@container` below it asks.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ContainerRef {
    /// The element's native id.
    pub id: u32,
    /// Its `container-name`s.
    pub names: Vec<String>,
    /// Whether only its width can be asked.
    pub is_inline_only: bool,
}

/// A size the host reports.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct BoxSize {
    /// CSS pixels.
    pub width: f64,
    /// CSS pixels.
    pub height: f64,
}

/// An element's resolved style, which its children inherit from.
#[derive(Debug, Clone, Default)]
pub struct ComputedStyle {
    /// The custom properties in force.
    pub custom: HashMap<String, String>,
    /// The `style` object.
    pub wire: JsObject,
    /// The containers above and including the element, nearest first.
    pub containers: Vec<ContainerRef>,
}

/// What a style is computed from.
#[derive(Debug, Clone, Copy)]
pub struct Input<'a> {
    /// The tree the element is in.
    pub tree: &'a Tree,
    /// The element.
    pub id: u32,
    /// What a container it declares is called; the engine names it by the element's id.
    pub container_id: u32,
    /// Its parent's style.
    pub parent: Option<&'a ComputedStyle>,
    /// The stylesheets, in the order they were registered.
    pub sheets: &'a [Arc<Stylesheet>],
    /// What media queries ask.
    pub environment: &'a Environment,
    /// The sizes the host reported.
    pub sizes: &'a HashMap<u32, BoxSize>,
}

/// A computed style and what is wrong with it.
#[derive(Debug, Clone, Default)]
pub struct Computation {
    /// The style.
    pub style: ComputedStyle,
    /// Declarations that do nothing, and why.
    pub problems: Vec<String>,
    /// Media features asked that the host cannot answer.
    pub unanswered: Vec<&'static str>,
}

fn apply_animation(
    wire: &mut JsObject,
    input: &Input<'_>,
    custom: &HashMap<String, String>,
    problems: &mut Vec<String>,
) {
    let Some(WireValue::Text(name)) = wire.get(engine::ANIMATION_NAME) else {
        return;
    };

    let name = name.clone();
    let is_dark = input.environment.is_dark;
    let steps = keyframes::resolve_keyframes(
        &name,
        input.sheets,
        |value| variables::resolve_value(value, custom, is_dark),
        problems,
    );
    match steps {
        Some(steps) => wire.insert(keys::KEYFRAMES, WireValue::Object(steps)),
        None => wire.retain(|key, _| !key.starts_with(ANIMATION_PREFIX)),
    }
}

// `Math.round`: halves go up, also below zero.
fn round(value: f64) -> f64 {
    let floor = value.floor();
    let is_upper_half = value - floor >= HALF;
    if is_upper_half {
        floor + 1.0
    } else {
        floor
    }
}

fn number_of(object: &JsObject, key: &str) -> Option<f64> {
    match object.get(key) {
        Some(WireValue::Number(number)) => Some(*number),
        _ => None,
    }
}

fn apply_aspect_ratio(wire: &mut JsObject, ratio: f64, tag: &str, problems: &mut Vec<String>) {
    match (number_of(wire, keys::WIDTH), number_of(wire, keys::HEIGHT)) {
        (Some(width), None) => wire.insert(keys::HEIGHT, WireValue::Number(round(width / ratio))),
        (None, Some(height)) => wire.insert(keys::WIDTH, WireValue::Number(round(height * ratio))),
        (None, None) => {
            let written = crate::javascript::number::format_number(ratio);
            problems.push(format!(
                "<{tag}> has an aspect-ratio of {written} and no width or height in px to size the other side from, so it does nothing"
            ));
        }
        (Some(_), Some(_)) => {}
    }
}

fn own_container(engine_keys: &JsObject, id: u32) -> Option<ContainerRef> {
    let Some(WireValue::Text(kind)) = engine_keys.get(engine::CONTAINER_TYPE) else {
        return None;
    };

    let names = match engine_keys.get(engine::CONTAINER_NAME) {
        Some(WireValue::Text(names)) => names.split(' ').map(str::to_owned).collect(),
        _ => Vec::new(),
    };
    Some(ContainerRef {
        id,
        names,
        is_inline_only: kind == INLINE_SIZE,
    })
}

/// Resolves one element's style.
pub fn compute_style(input: Input<'_>) -> Computation {
    let ancestors = input.parent.map_or(&[][..], |parent| &parent.containers);
    let mut unanswered = Vec::new();
    let matches = matching::collect(&input, ancestors, &mut unanswered);
    let mut wire = JsObject::new();
    if let Some(parent) = input.parent {
        for (key, value) in parent.wire.iter() {
            if is_inherited_key(key) {
                wire.insert(key.to_string(), value.clone());
            }
        }
    }

    let tag = input.tree.tag(input.id).unwrap_or_default();
    let mut application = Application {
        tag,
        is_dark: input.environment.is_dark,
        custom: input
            .parent
            .map_or_else(HashMap::new, |parent| parent.custom.clone()),
        problems: Vec::new(),
    };
    application.apply(&matches, None, &mut wire);
    let parts = application.parts(&matches);
    let Application {
        custom,
        mut problems,
        ..
    } = application;
    if !parts.is_empty() {
        wire.insert(keys::PARTS, WireValue::Object(parts));
    }

    apply_animation(&mut wire, &input, &custom, &mut problems);
    let mut engine_keys = JsObject::new();
    for (key, value) in wire.iter().filter(|(key, _)| is_engine_key(key)) {
        engine_keys.insert(key.to_string(), value.clone());
    }

    wire.retain(|key, _| !is_engine_key(key));
    if let Some(ratio) = number_of(&engine_keys, engine::ASPECT_RATIO) {
        apply_aspect_ratio(&mut wire, ratio, tag, &mut problems);
    }

    let mut containers: Vec<ContainerRef> = own_container(&engine_keys, input.container_id)
        .into_iter()
        .collect();
    containers.extend_from_slice(ancestors);
    wire.retain(|_, value| *value != WireValue::Null);
    Computation {
        style: ComputedStyle {
            custom,
            wire,
            containers,
        },
        problems,
        unanswered,
    }
}
