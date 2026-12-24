//! The features of a font: `font-variant` and its longhands, and the settings by their own tags.

use crate::javascript::number::{js_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::translate::text::words::{choice, keys, text, unquoted, unsupported};
use crate::values::value::split_value;
use crate::values::Translation;

/// A word, the group no two words are taken of, and the features of the font it stands for.
type Feature = (&'static str, u8, &'static [&'static str]);

const LIGATURES: &[Feature] = &[
    ("common-ligatures", 0, &["liga=1", "clig=1"]),
    ("no-common-ligatures", 0, &["liga=0", "clig=0"]),
    ("discretionary-ligatures", 1, &["dlig=1"]),
    ("no-discretionary-ligatures", 1, &["dlig=0"]),
    ("historical-ligatures", 2, &["hlig=1"]),
    ("no-historical-ligatures", 2, &["hlig=0"]),
    ("contextual", 3, &["calt=1"]),
    ("no-contextual", 3, &["calt=0"]),
];
const NO_LIGATURES: &[&str] = &["liga=0", "clig=0", "dlig=0", "hlig=0", "calt=0"];
const NUMERIC: &[Feature] = &[
    ("lining-nums", 0, &["lnum=1"]),
    ("oldstyle-nums", 0, &["onum=1"]),
    ("proportional-nums", 1, &["pnum=1"]),
    ("tabular-nums", 1, &["tnum=1"]),
    ("diagonal-fractions", 2, &["frac=1"]),
    ("stacked-fractions", 2, &["afrc=1"]),
    ("ordinal", 3, &["ordn=1"]),
    ("slashed-zero", 4, &["zero=1"]),
];
const EAST_ASIAN: &[Feature] = &[
    ("jis78", 0, &["jp78=1"]),
    ("jis83", 0, &["jp83=1"]),
    ("jis90", 0, &["jp90=1"]),
    ("jis04", 0, &["jp04=1"]),
    ("simplified", 0, &["smpl=1"]),
    ("traditional", 0, &["trad=1"]),
    ("full-width", 1, &["fwid=1"]),
    ("proportional-width", 1, &["pwid=1"]),
    ("ruby", 2, &["ruby=1"]),
];
/// The longhands that are lists of features, with the key of each.
const TABLES: [(&[Feature], &str); 3] = [
    (LIGATURES, wire::FONT_LIGATURES),
    (NUMERIC, wire::FONT_NUMERIC),
    (EAST_ASIAN, wire::FONT_EAST_ASIAN),
];
const CAPS: &[&str] = &[
    NORMAL,
    "small-caps",
    "all-small-caps",
    "petite-caps",
    "all-petite-caps",
    "unicase",
    "titling-caps",
];
const POSITIONS: &[&str] = &[NORMAL, "sub", "super"];
const EMOJIS: &[&str] = &[NORMAL, "text", "emoji", "unicode"];
const KERNINGS: &[&str] = &["auto", NORMAL, "none"];
const OPTICAL_SIZINGS: &[&str] = &["auto", "none"];
const RENDERINGS: &[&str] = &[
    "auto",
    "optimizespeed",
    "optimizelegibility",
    "geometricprecision",
];
const PALETTES: &[&str] = &[NORMAL, "light", "dark"];
const NORMAL: &str = "normal";
const WHOLE: f64 = 100.0;
/// The two palettes of a `palette-mix()`.
pub(crate) const PALETTE_MIX: &str = "mix";
const NONE: &str = "none";
const HISTORICAL_FORMS: &str = "historical-forms";
/// The functions of `font-variant-alternates`, which `@font-feature-values` gives numbers for.
pub(crate) const ALTERNATES: &[&str] = &[
    "stylistic",
    "styleset",
    "character-variant",
    "swash",
    "ornaments",
    "annotation",
];
const TAG_LENGTH: usize = 4;
const VARIANT_KEYS: [&str; 7] = [
    wire::FONT_LIGATURES,
    wire::FONT_CAPS,
    wire::FONT_NUMERIC,
    wire::FONT_EAST_ASIAN,
    wire::FONT_ALTERNATES,
    wire::FONT_POSITION,
    wire::FONT_EMOJI,
];

fn listed(features: Vec<String>) -> WireValue {
    if features.is_empty() {
        WireValue::Null
    } else {
        WireValue::List(features)
    }
}

fn owned(features: &[&str]) -> Vec<String> {
    features.iter().map(|&feature| feature.to_owned()).collect()
}

fn is_only(parts: &[String], word: &str) -> bool {
    parts.len() == 1 && parts.iter().all(|part| part == word)
}

// The features of the words, `None` when one is not of the table or two are of one group.
fn features_of(table: &[Feature], parts: &[String]) -> Option<Vec<String>> {
    let mut groups = Vec::new();
    let mut found = Vec::new();
    for part in parts {
        let (_, group, features) = table.iter().find(|(word, ..)| word == part)?;
        if groups.contains(group) {
            return None;
        }

        groups.push(*group);
        found.extend(owned(features));
    }

    Some(found)
}

fn feature_words((table, key): (&[Feature], &'static str), value: &str) -> Translation {
    let parts = split_value(&value.to_lowercase());
    let features = if is_only(&parts, NORMAL) {
        Some(Vec::new())
    } else {
        features_of(table, &parts).filter(|found| !found.is_empty())
    };
    features
        .map(|features| keys([(key, listed(features))]))
        .ok_or_else(|| {
            let words: Vec<&str> = table.iter().map(|(word, ..)| *word).collect();
            unsupported(value, &words)
        })
}

/// `font-variant-ligatures`.
pub(crate) fn font_variant_ligatures(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(NONE) {
        return Ok(keys([(wire::FONT_LIGATURES, listed(owned(NO_LIGATURES)))]));
    }

    feature_words((LIGATURES, wire::FONT_LIGATURES), value)
}

/// `font-variant-numeric`.
pub(crate) fn font_variant_numeric(value: &str) -> Translation {
    feature_words((NUMERIC, wire::FONT_NUMERIC), value)
}

/// `font-variant-east-asian`.
pub(crate) fn font_variant_east_asian(value: &str) -> Translation {
    feature_words((EAST_ASIAN, wire::FONT_EAST_ASIAN), value)
}

/// `font-variant-caps`: the host draws small capitals from large ones when the font has none.
pub(crate) fn font_variant_caps(value: &str) -> Translation {
    choice(CAPS, wire::FONT_CAPS, value)
}

/// `font-variant-position`.
pub(crate) fn font_variant_position(value: &str) -> Translation {
    choice(POSITIONS, wire::FONT_POSITION, value)
}

/// `font-variant-emoji`.
pub(crate) fn font_variant_emoji(value: &str) -> Translation {
    choice(EMOJIS, wire::FONT_EMOJI, value)
}

/// The function of a part of `font-variant-alternates` and the names inside it.
pub(crate) fn alternate_of(part: &str) -> Option<(&'static str, &str)> {
    let (name, inside) = part.strip_suffix(')')?.split_once('(')?;
    let lower = name.to_lowercase();
    let function = ALTERNATES.iter().find(|known| **known == lower)?;
    let names = js_trim(inside);
    (!names.is_empty()).then_some((*function, names))
}

fn is_alternate(part: &str) -> bool {
    part.eq_ignore_ascii_case(HISTORICAL_FORMS) || alternate_of(part).is_some()
}

/// `font-variant-alternates`: the names stay as written until the family is known.
pub(crate) fn font_variant_alternates(value: &str) -> Translation {
    let parts = split_value(value);
    if is_only(&parts, NORMAL) {
        return Ok(keys([(wire::FONT_ALTERNATES, WireValue::Null)]));
    }

    let is_readable = !parts.is_empty() && parts.iter().all(|part| is_alternate(part));
    if !is_readable {
        return Err(format!(
            "\"{value}\" is not \"normal\", historical-forms or a function of a name of @font-feature-values ({})",
            ALTERNATES.join(", ")
        ));
    }

    Ok(keys([(wire::FONT_ALTERNATES, listed(parts))]))
}

// One word of the longhands that take one: capitals, a position or an emoji's look.
fn one_word(word: &str) -> Option<JsObject> {
    [font_variant_caps, font_variant_position, font_variant_emoji]
        .into_iter()
        .find_map(|read| read(word).ok())
        .filter(|_| word != NORMAL)
}

/// `font-variant`: words of all the longhands at once.
pub(crate) fn font_variant(value: &str) -> Translation {
    let parts = split_value(value);
    let mut object = JsObject::new();
    for key in VARIANT_KEYS {
        object.insert(key, WireValue::Null);
    }

    if is_only(&parts, NORMAL) {
        return Ok(object);
    }

    if is_only(&parts, NONE) {
        object.assign(&font_variant_ligatures(NONE)?);
        return Ok(object);
    }

    let unreadable = || format!("\"{value}\" is not words of the font-variant properties");
    if parts.is_empty() {
        return Err(unreadable());
    }

    let mut alternates: Vec<String> = Vec::new();
    let mut sorted: [Vec<String>; TABLES.len()] = Default::default();
    for part in parts {
        let lower = part.to_lowercase();
        let own = TABLES
            .iter()
            .zip(sorted.iter_mut())
            .find(|((table, _), _)| table.iter().any(|(word, ..)| *word == lower));
        if let Some((_, words)) = own {
            words.push(lower);
        } else if is_alternate(&part) {
            alternates.push(part);
        } else {
            object.assign(&one_word(&lower).ok_or_else(unreadable)?);
        }
    }

    for ((table, key), words) in TABLES.iter().zip(&sorted) {
        let features = features_of(table, words).ok_or_else(unreadable)?;
        object.insert(*key, listed(features));
    }

    object.insert(wire::FONT_ALTERNATES, listed(alternates));
    Ok(object)
}

// The number after a tag: `on` and nothing are 1 where a feature is meant, not an axis.
fn number_after(rest: &[String], is_axis: bool) -> Option<f64> {
    let number = match rest {
        [] if !is_axis => 1.0,
        [number] => match number.to_lowercase().as_str() {
            "on" if !is_axis => 1.0,
            "off" if !is_axis => 0.0,
            number => js_number(number),
        },
        _ => return None,
    };
    number.is_finite().then_some(number)
}

/// `"smcp" on, "ss01" 2`: each tag with its number, as `smcp=1`.
pub(crate) fn tagged(value: &str, is_axis: bool) -> Option<Vec<String>> {
    top_level_arguments(value)
        .into_iter()
        .map(|item| {
            let parts = split_value(item);
            let (tag, rest) = parts.split_first()?;
            let name = unquoted(tag);
            let is_quoted = name.len() < tag.len();
            let is_tag = is_quoted && name.len() == TAG_LENGTH && name.is_ascii();
            let number = number_after(rest, is_axis)?;
            is_tag.then(|| format!("{name}={number}"))
        })
        .collect()
}

/// `font-feature-settings`: features by their OpenType tags.
pub(crate) fn font_feature_settings(value: &str) -> Translation {
    let found = settings(value, false)?;
    Ok(keys([(
        wire::FONT_FEATURES,
        found.map_or(WireValue::Null, listed),
    )]))
}

/// `font-variation-settings`: the axes of a variable font by their tags, each a number of its own so
/// it can move.
pub(crate) fn font_variation_settings(value: &str) -> Translation {
    let axes = settings(value, true)?.map(|found| {
        let mut axes = JsObject::new();
        for axis in &found {
            if let Some((tag, place)) = axis.split_once('=') {
                axes.insert(tag.to_owned(), WireValue::Number(js_number(place)));
            }
        }
        WireValue::Object(axes)
    });
    Ok(keys([(
        wire::FONT_VARIATIONS,
        axes.unwrap_or(WireValue::Null),
    )]))
}

fn settings(value: &str, is_axis: bool) -> Result<Option<Vec<String>>, String> {
    if js_trim(value).eq_ignore_ascii_case(NORMAL) {
        return Ok(None);
    }

    tagged(value, is_axis).map(Some).ok_or_else(|| {
        format!("\"{value}\" is not \"normal\" or tags of four letters in quotes, each with a number, comma separated")
    })
}

/// `font-kerning`.
pub(crate) fn font_kerning(value: &str) -> Translation {
    choice(KERNINGS, wire::FONT_KERNING, value)
}

/// `font-optical-sizing`.
pub(crate) fn font_optical_sizing(value: &str) -> Translation {
    choice(OPTICAL_SIZINGS, wire::FONT_OPTICAL_SIZING, value)
}

/// `text-rendering`.
pub(crate) fn text_rendering(value: &str) -> Translation {
    choice(RENDERINGS, wire::TEXT_RENDERING, value)
}

/// `font-palette`: one of the font's own, one of `@font-palette-values`, or a mix of two.
pub(crate) fn font_palette(value: &str) -> Translation {
    let value = js_trim(value);
    let mixed = value
        .strip_prefix("palette-mix(")
        .and_then(|rest| rest.strip_suffix(')'));
    if let Some(mixed) = mixed {
        return palette_mix(mixed).map(|palette| keys([(wire::FONT_PALETTE, palette)]));
    }

    let is_named = value.starts_with("--") && !value.contains(char::is_whitespace);
    if is_named {
        return Ok(keys([(wire::FONT_PALETTE, text(value))]));
    }

    choice(PALETTES, wire::FONT_PALETTE, value)
}

fn palette_mix(body: &str) -> Result<WireValue, String> {
    let unread = || {
        format!("\"palette-mix({body})\" is not a palette-mix(): write a color space and two palettes, as palette-mix(in oklab, --day, --night 30%)")
    };
    let arguments = top_level_arguments(body);
    let [space, first, second] = arguments.as_slice() else {
        return Err(unread());
    };
    let is_oklab = match js_trim(space).to_ascii_lowercase().as_str() {
        "in oklab" => true,
        "in srgb" => false,
        _ => {
            return Err(format!(
                "palette-mix() mixes \"in oklab\" or \"in srgb\" here, not \"{space}\""
            ))
        }
    };
    let (first, first_share) = mixed_palette(first).ok_or_else(unread)?;
    let (second, second_share) = mixed_palette(second).ok_or_else(unread)?;
    let (from, to) = match (first_share, second_share) {
        (None, None) => (WHOLE / 2.0, WHOLE / 2.0),
        (Some(from), None) => (from, WHOLE - from),
        (None, Some(to)) => (WHOLE - to, to),
        (Some(from), Some(to)) => (from, to),
    };
    let has_shares = from + to > 0.0;
    if !has_shares {
        return Err(unread());
    }

    let mut palette = JsObject::new();
    palette.insert(PALETTE_MIX, WireValue::Array(vec![first, second]));
    palette.insert("share", WireValue::Number(to / (from + to)));
    palette.insert("isOklab", WireValue::Bool(is_oklab));
    Ok(WireValue::Object(palette))
}

// One palette of a mix, with its share when it has one.
fn mixed_palette(value: &str) -> Option<(WireValue, Option<f64>)> {
    let mut name = None;
    let mut share = None;
    for word in split_value(value) {
        if let Some(percent) = word.strip_suffix('%') {
            let percent = js_number(percent);
            let is_share = share.is_none() && (0.0..=WHOLE).contains(&percent);
            if !is_share {
                return None;
            }

            share = Some(percent);
            continue;
        }

        let is_known = word.starts_with("--") || PALETTES.contains(&word.as_str());
        let is_first = name.is_none();
        let is_wrong = !is_known || !is_first;
        if is_wrong {
            return None;
        }

        name = Some(text(&word));
    }

    name.map(|name| (name, share))
}
