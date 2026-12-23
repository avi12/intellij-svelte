//! One element's style: what it inherits, what its rules say, and what the engine works out.

mod apply;
mod index;
mod keyframes;
mod matching;
mod variables;
mod wide;

use std::collections::HashMap;

use crate::environment::Environment;
use crate::javascript::object::{JsObject, WireValue};
use crate::model::tree::Tree;
use crate::stylesheet::{best_face, FontFace};
use crate::values::keys::{engine, wire as keys};
use crate::values::properties::is_engine_key;
use crate::values::units::{Extent, Units, DEFAULT_FONT_SIZE};
use apply::Application;
use matching::Phase;
use wide::Heritage;

pub use index::RuleSet;

const INLINE_SIZE: &str = "inline-size";
const HALF: f64 = 0.5;
const ANIMATION_PREFIX: &str = "animation";
const ITALIC: &str = "italic";
const NORMAL_WEIGHT: u16 = 400;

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
    /// The keys only the engine reads, for a child that asks to inherit one.
    pub engine_keys: JsObject,
    /// The containers above and including the element, nearest first.
    pub containers: Vec<ContainerRef>,
    /// The root element's font size, what `rem` reads; `None` is the IDE's default.
    pub root_font_size: Option<f64>,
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
    /// The stylesheets, indexed.
    pub rules: &'a RuleSet,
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
    units: &Units,
    problems: &mut Vec<String>,
) {
    let Some(WireValue::Text(name)) = wire.get(engine::ANIMATION_NAME) else {
        return;
    };

    let name = name.clone();
    let is_dark = input.environment.is_dark;
    let steps = keyframes::resolve_keyframes(
        &name,
        input.rules.sheets(),
        |value| variables::resolve_value(value, custom, is_dark, units),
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

fn finite_or_zero(size: f64) -> f64 {
    if size.is_finite() {
        size
    } else {
        0.0
    }
}

// What the element's relative units stand for before its own `font-size` is read.
fn units_of(input: &Input<'_>, ancestors: &[ContainerRef]) -> Units {
    let inherited = input
        .parent
        .and_then(|parent| parent.wire.get(keys::FONT_SIZE));
    let font_size = match inherited {
        Some(WireValue::Number(size)) => *size,
        _ => DEFAULT_FONT_SIZE,
    };
    let root_font_size = input
        .parent
        .and_then(|parent| parent.root_font_size)
        .unwrap_or(DEFAULT_FONT_SIZE);
    let size_of = |container: &ContainerRef| input.sizes.get(&container.id).copied();
    let container_width = ancestors.iter().find_map(size_of).map(|size| size.width);
    let container_height = ancestors
        .iter()
        .filter(|container| !container.is_inline_only)
        .find_map(size_of)
        .map(|size| size.height);
    Units {
        font_size,
        root_font_size,
        viewport: Extent {
            width: finite_or_zero(input.environment.width),
            height: finite_or_zero(input.environment.height),
        },
        container_width,
        container_height,
    }
}

// A family an `@font-face` names comes with the file the host loads it from.
fn add_font_file(wire: &mut JsObject, faces: &[FontFace]) {
    let Some(WireValue::Text(family)) = wire.get(keys::FONT_FAMILY) else {
        return;
    };

    let weight = number_of(wire, keys::FONT_WEIGHT).map_or(NORMAL_WEIGHT, whole_weight);
    let is_italic =
        matches!(wire.get(keys::FONT_STYLE), Some(WireValue::Text(style)) if style == ITALIC);
    if let Some(face) = best_face(faces, family, weight, is_italic) {
        let source = face.source.clone();
        wire.insert(keys::FONT_FILE, WireValue::Text(source));
    }
}

fn with_font_files(parts: &JsObject, faces: &[FontFace]) -> JsObject {
    let mut out = JsObject::new();
    for (name, value) in parts.iter() {
        let value = match value {
            WireValue::Object(part) => {
                let mut part = part.clone();
                add_font_file(&mut part, faces);
                WireValue::Object(part)
            }
            other => other.clone(),
        };
        out.insert(name.to_string(), value);
    }

    out
}

fn whole_weight(weight: f64) -> u16 {
    format!("{:.0}", round(weight))
        .parse()
        .unwrap_or(NORMAL_WEIGHT)
}

// What the `@starting-style` rules make of the element, when any picks it. Its problems are
// those of the shown style, so they are not named again.
fn starting_style(input: &Input<'_>, units: Units) -> Option<JsObject> {
    let ancestors = input.parent.map_or(&[][..], |parent| &parent.containers);
    let matches = matching::collect(input, Phase::Starting, ancestors, &mut Vec::new());
    if !matches.iter().any(|found| found.is_starting) {
        return None;
    }

    let mut wire = application_of(input, units).apply(&matches, None, heritage_of(input));
    wire.retain(|key, value| !is_engine_key(key) && *value != WireValue::Null);
    Some(wire)
}

fn heritage_of<'a>(input: &Input<'a>) -> Heritage<'a> {
    Heritage {
        wire: input.parent.map(|parent| &parent.wire),
        engine_keys: input.parent.map(|parent| &parent.engine_keys),
        takes: None,
    }
}

fn application_of<'a>(input: &Input<'a>, units: Units) -> Application<'a> {
    Application {
        tag: input.tree.tag(input.id).unwrap_or_default(),
        attributes: input.tree.node(input.id).map(|node| &node.attributes),
        is_dark: input.environment.is_dark,
        units,
        inherited_font_size: units.font_size,
        custom: variables::inherited(
            input.parent.map(|parent| &parent.custom),
            input.rules.registered(),
        ),
        custom_above: input.parent.map(|parent| &parent.custom),
        registered: input.rules.registered(),
        problems: Vec::new(),
    }
}

/// Resolves one element's style.
pub fn compute_style(input: Input<'_>) -> Computation {
    let ancestors = input.parent.map_or(&[][..], |parent| &parent.containers);
    let mut unanswered = Vec::new();
    let matches = matching::collect(&input, Phase::Shown, ancestors, &mut unanswered);
    let tag = input.tree.tag(input.id).unwrap_or_default();
    let units = units_of(&input, ancestors);
    let starting = input
        .rules
        .has_starting_styles()
        .then(|| starting_style(&input, units))
        .flatten();
    let mut application = application_of(&input, units);
    let mut wire = application.apply(&matches, None, heritage_of(&input));
    let parts = application.parts(&matches, &wire);
    let Application {
        custom,
        mut problems,
        units,
        ..
    } = application;
    let parts = with_font_files(&parts, input.rules.fonts());
    if !parts.is_empty() {
        wire.insert(keys::PARTS, WireValue::Object(parts));
    }

    apply_animation(&mut wire, &input, &custom, &units, &mut problems);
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
    add_font_file(&mut wire, input.rules.fonts());
    if let Some(starting) = starting {
        wire.insert(keys::STARTING_STYLE, WireValue::Object(starting));
    }

    Computation {
        style: ComputedStyle {
            custom,
            wire,
            engine_keys,
            containers,
            root_font_size: Some(
                input
                    .parent
                    .and_then(|parent| parent.root_font_size)
                    .unwrap_or(units.font_size),
            ),
        },
        problems,
        unanswered,
    }
}
