//! What the fonts of the sheets make of an element's style: the files its families come from, the
//! features its alternates stand for and the colors of its palette.

use crate::cascade::index::RuleSet;
use crate::cascade::number_of;
use crate::javascript::object::{JsObject, WireValue};
use crate::stylesheet::{best_faces, features_of, BasePalette, FontFace, Wanted};
use crate::values::keys::wire as keys;
use crate::values::PALETTE_MIX;

const ITALIC: &str = "italic";
const NORMAL_WEIGHT: u16 = 400;
const NORMAL_WIDTH: f64 = 100.0;
const NAMED_PALETTE: &str = "--";

fn whole_weight(weight: f64) -> u16 {
    format!("{weight:.0}").parse().unwrap_or(NORMAL_WEIGHT)
}

fn object_of(entries: Vec<(&'static str, WireValue)>) -> WireValue {
    let mut object = JsObject::new();
    for (key, value) in entries {
        object.insert(key, value);
    }

    WireValue::Object(object)
}

fn number(value: impl Into<f64>) -> WireValue {
    WireValue::Number(value.into())
}

// The families of a style, lower case, in the order they are tried.
fn families_of(wire: &JsObject) -> Vec<String> {
    let written: Vec<&String> = match (wire.get(keys::FONT_FAMILIES), wire.get(keys::FONT_FAMILY)) {
        (Some(WireValue::List(families)), _) => families.iter().collect(),
        (_, Some(WireValue::Text(family))) => vec![family],
        _ => Vec::new(),
    };
    written
        .into_iter()
        .map(|family| family.to_lowercase())
        .collect()
}

// A face as the host reads it; what the font itself says stays out.
fn face_object(face: &FontFace) -> WireValue {
    let mut entries = vec![("family", WireValue::Text(face.family.clone()))];
    if let Some(source) = &face.source {
        entries.push(("file", WireValue::Text(source.clone())));
    }

    if !face.locals.is_empty() {
        entries.push(("locals", WireValue::List(face.locals.clone())));
    }

    entries.push((
        "weights",
        WireValue::Array(vec![number(face.lightest), number(face.heaviest)]),
    ));
    if face.is_italic {
        entries.push(("isItalic", WireValue::Bool(true)));
    }

    if !face.characters.is_empty() {
        let ranges = face
            .characters
            .iter()
            .map(|(first, last)| WireValue::Array(vec![number(*first), number(*last)]));
        entries.push(("ranges", WireValue::Array(ranges.collect())));
    }

    for (key, share) in [
        ("ascent", face.metrics.ascent),
        ("descent", face.metrics.descent),
        ("lineGap", face.metrics.line_gap),
        ("sizeAdjust", face.size_adjust),
    ] {
        if let Some(share) = share {
            entries.push((key, number(share)));
        }
    }

    for (key, settings) in [
        ("features", &face.features),
        ("variations", &face.variations),
    ] {
        if !settings.is_empty() {
            entries.push((key, WireValue::List(settings.clone())));
        }
    }

    object_of(entries)
}

fn add_faces(wire: &mut JsObject, families: &[String], faces: &[FontFace]) {
    let is_italic =
        matches!(wire.get(keys::FONT_STYLE), Some(WireValue::Text(style)) if style == ITALIC);
    let wanted = Wanted {
        weight: number_of(wire, keys::FONT_WEIGHT).map_or(NORMAL_WEIGHT, whole_weight),
        is_italic,
        width: number_of(wire, keys::FONT_WIDTH).unwrap_or(NORMAL_WIDTH),
    };
    let found: Vec<(usize, &FontFace)> = families
        .iter()
        .enumerate()
        .flat_map(|(i_family, family)| {
            let best = best_faces(faces, family, wanted);
            best.into_iter().map(move |face| (i_family, face))
        })
        .collect();
    let first = found.iter().find(|(i_family, _)| *i_family == 0);
    if let Some(source) = first.and_then(|(_, face)| face.source.as_ref()) {
        wire.insert(keys::FONT_FILE, WireValue::Text(source.clone()));
    }

    // One file with nothing more to say of it is all `fontFile` needs to carry.
    let is_simple = match found.as_slice() {
        [] => true,
        [(0, face)] => face.is_plain(),
        _ => false,
    };
    if !is_simple {
        let faces = found.iter().map(|(_, face)| face_object(face)).collect();
        wire.insert(keys::FONT_FACES, WireValue::Array(faces));
    }
}

fn add_alternates(wire: &mut JsObject, families: &[String], rules: &RuleSet) {
    let Some(WireValue::List(items)) = wire.get(keys::FONT_ALTERNATES) else {
        return;
    };

    let features: Vec<String> = items
        .iter()
        .flat_map(|item| features_of(item, families, rules.feature_values()))
        .collect();
    if features.is_empty() {
        wire.remove(keys::FONT_ALTERNATES);
    } else {
        wire.insert(keys::FONT_ALTERNATES, WireValue::List(features));
    }
}

fn add_palette(wire: &mut JsObject, families: &[String], rules: &RuleSet) {
    let Some(asked) = wire.get(keys::FONT_PALETTE) else {
        return;
    };

    let palette = palette_of(asked, families, rules);
    let is_known = palette == *asked;
    if is_known {
        return;
    }

    let is_undefined = palette == WireValue::Null;
    if is_undefined {
        wire.remove(keys::FONT_PALETTE);
    } else {
        wire.insert(keys::FONT_PALETTE, palette);
    }
}

// A palette by its colors: a name nothing defines is the font's own first one.
fn palette_of(asked: &WireValue, families: &[String], rules: &RuleSet) -> WireValue {
    if let WireValue::Object(mix) = asked {
        let Some(WireValue::Array(sides)) = mix.get(PALETTE_MIX) else {
            return asked.clone();
        };
        let sides = sides.iter().map(|side| palette_of(side, families, rules));
        let mut mix = mix.clone();
        mix.insert(PALETTE_MIX, WireValue::Array(sides.collect()));
        return WireValue::Object(mix);
    }

    let WireValue::Text(name) = asked else {
        return asked.clone();
    };
    if !name.starts_with(NAMED_PALETTE) {
        return asked.clone();
    }

    let palette = rules.palettes().iter().rev().find(|palette| {
        let is_of_family = palette
            .families
            .iter()
            .any(|family| families.contains(family));
        palette.name == *name && is_of_family
    });
    let Some(palette) = palette else {
        return WireValue::Null;
    };

    let base = match &palette.base {
        BasePalette::Index(index) => number(*index),
        BasePalette::Ground(ground) => WireValue::Text(ground.clone()),
    };
    let colors = palette
        .colors
        .iter()
        .map(|(place, color)| WireValue::Array(vec![number(*place), number(*color)]));
    let colors = WireValue::Array(colors.collect());
    object_of(vec![("base", base), ("colors", colors)])
}

/// What a style asks of a font that only a file can give: Java has no way to change an installed one.
pub(crate) fn needs_a_file(wire: &JsObject) -> Option<String> {
    let has_file = [keys::FONT_FACES, keys::FONT_FILE]
        .iter()
        .any(|key| wire.get(key).is_some());
    let asked = [
        (keys::FONT_VARIATIONS, "font-variation-settings"),
        (keys::FONT_PALETTE, "font-palette"),
    ];
    let (_, property) = asked
        .into_iter()
        .find(|(key, _)| !has_file && wire.get(key).is_some())?;
    Some(format!(
        "{property} does nothing to an installed font: ship the font with the plugin and name it in an @font-face"
    ))
}

/// Adds what the sheets say of the fonts of a style.
pub(crate) fn add_fonts(wire: &mut JsObject, rules: &RuleSet) {
    let families = families_of(wire);
    add_alternates(wire, &families, rules);
    add_palette(wire, &families, rules);
    add_faces(wire, &families, rules.fonts());
}

/// [`add_fonts`] to each of an element's parts.
pub(crate) fn with_fonts(parts: &JsObject, rules: &RuleSet) -> JsObject {
    let mut out = JsObject::new();
    for (name, value) in parts.iter() {
        let mut value = value.clone();
        if let WireValue::Object(part) = &mut value {
            add_fonts(part, rules);
        }

        out.insert(name.to_string(), value);
    }

    out
}
