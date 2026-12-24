//! One element's style: what it inherits, what its rules say, and what the engine works out.

mod apply;
mod containers;
mod index;
mod layers;
mod logical;
mod matching;
mod motion;
mod readings;
mod scheme;
mod scoping;
mod substitution;
mod surroundings;
mod variables;
mod wide;
mod zoom;

use std::borrow::Cow;
use std::collections::HashMap;
use std::sync::LazyLock;

use crate::environment::Environment;
use crate::javascript::object::{JsObject, WireValue};
use crate::model::tree::Tree;
use crate::stylesheet::{best_face, FontFace};
use crate::values::keys::{engine, wire as keys};
use crate::values::properties::is_engine_key;
use crate::values::units::{Extent, FontUnits, Units, DEFAULT_FONT_SIZE};
use apply::Application;
use containers::own_container;
use matching::{Match, Phase};
use motion::custom::Level;
use motion::{compose, Scene};
use readings::text_color;
use substitution::Substitution;
use surroundings::Surroundings;
use wide::Heritage;

pub use containers::{ContainerRef, ContainerStyle, Containment};
pub use index::RuleSet;
pub use motion::Inheritance;
pub(crate) use substitution::has_substitution;

const HALF: f64 = 0.5;
static NO_CUSTOM: LazyLock<HashMap<String, String>> = LazyLock::new(HashMap::new);
const ITALIC: &str = "italic";
const NORMAL_WEIGHT: u16 = 400;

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
    /// What moves that its children take.
    pub motion: Inheritance,
    /// The containers above and including the element, nearest first.
    pub containers: Vec<ContainerRef>,
    /// The root element's font size, what `rem` reads; `None` is the IDE's default.
    pub root_font_size: Option<f64>,
    /// The rest of what the root element's font is, what `rlh` and `rch` read.
    pub root_font: Option<FontUnits>,
    /// How many times larger `zoom` makes the element and what is in it; `None` is as it is.
    pub zoom: Option<f64>,
}

impl ComputedStyle {
    /// The `style` object as the host gets it.
    pub fn sent(&self) -> Cow<'_, JsObject> {
        self.zoomed(&self.wire)
    }

    /// `style` with every length as long as the element's `zoom` makes it.
    pub fn zoomed<'a>(&self, style: &'a JsObject) -> Cow<'a, JsObject> {
        zoom::sent(style, self.zoom)
    }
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
    /// The style it had, `None` for a new element.
    pub before: Option<&'a ComputedStyle>,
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

// A side in px gives the other here; any other box is sized by the ratio where it is laid out.
fn apply_aspect_ratio(wire: &mut JsObject) {
    let Some(ratio) = number_of(wire, keys::ASPECT_RATIO) else {
        return;
    };

    let sides = (number_of(wire, keys::WIDTH), number_of(wire, keys::HEIGHT));
    match sides {
        (Some(width), None) => wire.insert(keys::HEIGHT, WireValue::Number(round(width / ratio))),
        (None, Some(height)) => wire.insert(keys::WIDTH, WireValue::Number(round(height * ratio))),
        (None, None) => return,
        (Some(_), Some(_)) => {}
    }

    wire.remove(keys::ASPECT_RATIO);
}

// How many times larger the element is. A component that nobody gave a font size has the IDE's,
// which no zoom reaches, so it is given that size here.
fn apply_zoom(
    wire: &mut JsObject,
    engine_keys: &JsObject,
    input: &Input<'_>,
    font_size: f64,
) -> Option<f64> {
    let above = input.parent.and_then(|parent| parent.zoom);
    let zoom = zoom::combined(number_of(engine_keys, engine::ZOOM), above);
    let is_unsized = zoom.is_some() && wire.get(keys::FONT_SIZE).is_none();
    if is_unsized {
        wire.insert(keys::FONT_SIZE, WireValue::Number(font_size));
    }

    zoom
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
    let size_of = |container: &ContainerRef| container.size(input.sizes);
    let container_width = ancestors.iter().find_map(size_of).map(|size| size.width);
    let container_height = ancestors
        .iter()
        .filter(|container| container.containment == Containment::Size)
        .find_map(size_of)
        .map(|size| size.height);
    let above = input.parent.map(|parent| &parent.wire);
    let font = Surroundings::around(input).font_units(above, font_size);
    Units {
        font_size,
        root_font_size,
        font,
        root_font: input
            .parent
            .and_then(|parent| parent.root_font)
            .unwrap_or(font),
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

// What the functions of a value read of the element, but for its own custom properties.
fn substitution_of<'a>(input: &Input<'a>, units: &'a Units) -> Substitution<'a> {
    Substitution {
        custom: &NO_CUSTOM,
        custom_above: input.parent.map(|parent| &parent.custom),
        registered: input.rules.registered(),
        functions: input.rules.functions(),
        tree: input.tree,
        element: input.id,
        environment: input.environment,
        units,
    }
}

fn application_of<'a>(input: &Input<'a>, units: Units) -> Application<'a> {
    Application {
        tag: input.tree.tag(input.id).unwrap_or_default(),
        input: *input,
        surroundings: Surroundings::around(input),
        current_color: None,
        is_right_to_left: false,
        units,
        inherited_font_size: units.font_size,
        inherited_font: units.font,
        custom: variables::inherited(
            input.parent.map(|parent| &parent.custom),
            input.rules.registered(),
        ),
        animated: None,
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
    let units = units_of(&input, ancestors);
    let drawn = scheme::environment_of(&input, &matches, || {
        application_of(&input, units).apply(&matches, None, heritage_of(&input))
    });
    let is_forced = drawn.is_dark != input.environment.is_dark;
    let input = Input {
        environment: &drawn,
        ..input
    };
    let mut computation = compute_matched(input, &matches, units);
    if is_forced {
        let tag = input.tree.tag(input.id).unwrap_or_default();
        scheme::dress(&mut computation.style.wire, tag, &drawn);
    }

    computation.unanswered = unanswered;
    computation
}

// The style the declarations of `matches` make.
fn compute_matched(input: Input<'_>, matches: &[Match<'_>], units: Units) -> Computation {
    let ancestors = input.parent.map_or(&[][..], |parent| &parent.containers);
    let starting = input
        .rules
        .has_starting_styles()
        .then(|| starting_style(&input, units))
        .flatten();
    // The style again, with the custom properties an animation has reached
    let restyle = |animated: &HashMap<String, String>, level: Level| {
        let mut application = application_of(&input, units);
        let is_own = level == Level::Own;
        if is_own {
            application.animated = Some(animated);
        } else {
            application.custom.extend(animated.clone());
        }

        let mut wire = application.apply(matches, None, heritage_of(&input));
        let parts = application.parts(matches, &wire);
        if !parts.is_empty() {
            wire.insert(keys::PARTS, WireValue::Object(parts));
        }

        wire
    };
    let mut application = application_of(&input, units);
    let mut wire = application.apply(matches, None, heritage_of(&input));
    let parts = application.parts(matches, &wire);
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

    let current_color = text_color(&wire);
    let scene = Scene {
        input: &input,
        matches,
        custom: &custom,
        units: &units,
        current_color: current_color.as_deref(),
        restyle: &restyle,
    };
    let motion = compose(&mut wire, &scene, &mut problems);
    let mut engine_keys = JsObject::new();
    for (key, value) in wire.iter().filter(|(key, _)| is_engine_key(key)) {
        engine_keys.insert(key.to_string(), value.clone());
    }

    wire.retain(|key, _| !is_engine_key(key));
    apply_aspect_ratio(&mut wire);

    wire.retain(|_, value| *value != WireValue::Null);
    let zoom = apply_zoom(&mut wire, &engine_keys, &input, units.font_size);
    add_font_file(&mut wire, input.rules.fonts());
    if let Some(starting) = starting {
        wire.insert(keys::STARTING_STYLE, WireValue::Object(starting));
    }

    let custom = Substitution {
        custom: &custom,
        ..substitution_of(&input, &units)
    }
    .settled();
    let mut style = ComputedStyle {
        motion,
        custom,
        wire,
        engine_keys,
        containers: Vec::new(),
        root_font_size: Some(
            input
                .parent
                .and_then(|parent| parent.root_font_size)
                .unwrap_or(units.font_size),
        ),
        root_font: Some(
            input
                .parent
                .and_then(|parent| parent.root_font)
                .unwrap_or(units.font),
        ),
        zoom,
    };
    style.containers = own_container(&style, &input, units)
        .into_iter()
        .chain(ancestors.iter().cloned())
        .collect();
    Computation {
        style,
        problems,
        unanswered: Vec::new(),
    }
}
