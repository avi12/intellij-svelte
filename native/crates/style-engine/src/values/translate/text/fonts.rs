//! Fonts: family, weight, width, slant, size and the `font` shorthand.

use crate::javascript::number::{js_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::read::{angle, ident, length_percentage, string};
use crate::values::translate::text::lines::line_height;
use crate::values::translate::text::words::{choice, keys, text, unquoted, unsupported};
use crate::values::translate::{color, single, GENERIC_FAMILIES};
use crate::values::units::DEFAULT_FONT_SIZE;
use crate::values::value::split_value;
use crate::values::Translation;

const BOLD_FROM: u32 = 600;
const NORMAL_WEIGHT: f64 = 400.0;
const BOLD_WEIGHT: f64 = 700.0;
const LIGHTEST_WEIGHT: f64 = 100.0;
const HEAVIEST_WEIGHT: f64 = 900.0;
const FULL_PERCENT: f64 = 100.0;
/// The weights below which `bolder` and `lighter` step, and where each step leads.
const BOLDER_STEPS: [(f64, f64); 3] = [
    (350.0, NORMAL_WEIGHT),
    (550.0, BOLD_WEIGHT),
    (HEAVIEST_WEIGHT, HEAVIEST_WEIGHT),
];
const LIGHTER_STEPS: [(f64, f64); 3] = [
    (550.0, LIGHTEST_WEIGHT),
    (750.0, NORMAL_WEIGHT),
    (f64::INFINITY, BOLD_WEIGHT),
];
/// What `larger` multiplies by and `smaller` divides by.
const SIZE_STEP: f64 = 1.2;
/// What a browser's `medium` is in px, which the other keywords are sizes beside.
const MEDIUM: f64 = 16.0;
const SIZES: [(&str, f64); 8] = [
    ("xx-small", 9.0),
    ("x-small", 10.0),
    ("small", 13.0),
    ("medium", MEDIUM),
    ("large", 18.0),
    ("x-large", 24.0),
    ("xx-large", 32.0),
    ("xxx-large", 48.0),
];
const WIDTHS: [(&str, f64); 9] = [
    ("normal", 100.0),
    ("ultra-condensed", 50.0),
    ("extra-condensed", 62.5),
    ("condensed", 75.0),
    ("semi-condensed", 87.5),
    ("semi-expanded", 112.5),
    ("expanded", 125.0),
    ("extra-expanded", 150.0),
    ("ultra-expanded", 200.0),
];
/// The generic families only the host can name a font for.
const HOST_FAMILIES: &[&str] = &[
    "system-ui",
    "ui-sans-serif",
    "ui-serif",
    "ui-monospace",
    "ui-rounded",
    "cursive",
    "fantasy",
    "math",
    "emoji",
    "fangsong",
];
/// The fonts of the system, and the size each has in the IDE; `None` is the size of its labels.
const SYSTEM_FONTS: [(&str, Option<f64>); 6] = [
    ("caption", None),
    ("icon", None),
    ("menu", None),
    ("message-box", None),
    ("small-caption", Some(11.0)),
    ("status-bar", Some(12.0)),
];
const FONT_STYLES: &[&str] = &["normal", "italic", "oblique", "oblique <angle>"];
const OBLIQUE_WORD: &str = "oblique";
const MOST_SLANT: f64 = 90.0;
/// The angle `oblique` leans by when none is written.
const OBLIQUE: f64 = 14.0;
const SYNTHESIS: &[&str] = &["auto", "none"];
/// The longhands of `font-synthesis`: the word the shorthand allows each by, and its key.
const SYNTHESES: [(&str, &str); 4] = [
    ("weight", wire::FONT_SYNTHESIS_WEIGHT),
    ("style", wire::FONT_SYNTHESIS_STYLE),
    ("small-caps", wire::FONT_SYNTHESIS_CAPS),
    ("position", wire::FONT_SYNTHESIS_POSITION),
];
const ADJUST_METRICS: &[&str] = &[
    "ex-height",
    "cap-height",
    "ch-width",
    "ic-width",
    "ic-height",
];
const FROM_FONT: &str = "from-font";

/// What a relative weight and size are relative to: the text above.
#[derive(Debug, Clone, Copy)]
pub(crate) struct FontAbove {
    /// Its size in px.
    pub(crate) size: f64,
    /// Its weight.
    pub(crate) weight: f64,
}

impl Default for FontAbove {
    fn default() -> Self {
        Self {
            size: DEFAULT_FONT_SIZE,
            weight: NORMAL_WEIGHT,
        }
    }
}

/// `color`: `currentColor` is the color above, which the cascade gives.
pub(crate) fn text_color(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case("currentcolor") {
        return single(wire::COLOR, WireValue::Null);
    }

    color(wire::COLOR, value)
}

fn weight_of(word: &str, above: FontAbove) -> Option<f64> {
    let step = |steps: [(f64, f64); 3]| {
        steps
            .into_iter()
            .find(|(below, _)| above.weight < *below)
            .map_or(above.weight, |(_, weight)| weight)
    };
    let weight = match word {
        "normal" => NORMAL_WEIGHT,
        "bold" => BOLD_WEIGHT,
        "bolder" => step(BOLDER_STEPS),
        "lighter" => step(LIGHTER_STEPS).min(above.weight),
        number => js_number(number),
    };
    (weight >= 1.0).then_some(weight)
}

/// `font-weight`: a number or a keyword, `bolder` and `lighter` by the weight above.
pub(crate) fn font_weight_below(value: &str, above: FontAbove) -> Translation {
    let weight = weight_of(&js_trim(value).to_lowercase(), above).ok_or_else(|| {
        format!("\"{value}\" is not a weight (supported: normal, bold, bolder, lighter and a number; {BOLD_FROM} and up is bold)")
    })?;
    single(wire::FONT_WEIGHT, WireValue::Number(weight))
}

/// [`font_weight_below`] a text of a normal weight.
pub(crate) fn font_weight(value: &str) -> Translation {
    font_weight_below(value, FontAbove::default())
}

fn size_in(value: &str, above: FontAbove) -> Option<f64> {
    let keyword = match value {
        "larger" => Some(above.size * SIZE_STEP),
        "smaller" => Some(above.size / SIZE_STEP),
        other => SIZES
            .iter()
            .find(|(name, _)| *name == other)
            .map(|(_, size)| size / MEDIUM * DEFAULT_FONT_SIZE),
    };
    if keyword.is_some() {
        return keyword;
    }

    let size = length_percentage(value)?.pixels_of(above.size)?;
    (size >= 0.0).then_some(size)
}

/// `font-size`: a length, a keyword, or a share of the size above.
pub(crate) fn font_size_below(value: &str, above: FontAbove) -> Translation {
    let size = size_in(&js_trim(value).to_lowercase(), above).ok_or_else(|| {
        format!("\"{value}\" is not a size: a length, a percentage, larger, smaller, or xx-small to xxx-large")
    })?;
    single(wire::FONT_SIZE, WireValue::Number(size))
}

/// [`font_size_below`] a text of the IDE's own size.
pub(crate) fn font_size(value: &str) -> Translation {
    font_size_below(value, FontAbove::default())
}

/// A width in percent of the normal one.
pub(crate) fn width_of(word: &str) -> Option<f64> {
    let keyword = WIDTHS
        .iter()
        .find(|(name, _)| *name == word)
        .map(|(_, width)| *width);
    if keyword.is_some() {
        return keyword;
    }

    length_percentage(word)?
        .percentage()
        .filter(|percent| *percent > 0.0)
}

fn width_keys(width: f64) -> JsObject {
    let is_normal = (width - FULL_PERCENT).abs() < f64::EPSILON;
    let written = if is_normal {
        WireValue::Null
    } else {
        WireValue::Number(width)
    };
    keys([(wire::FONT_WIDTH, written)])
}

/// `font-width` and `font-stretch`: how narrow or wide a face of the family to take.
pub(crate) fn font_width(value: &str) -> Translation {
    width_of(&js_trim(value).to_lowercase())
        .map(width_keys)
        .ok_or_else(|| unsupported(value, &WIDTHS.map(|(name, _)| name)))
}

fn slant_of(word: &str) -> Option<f64> {
    angle(word).filter(|slant| slant.abs() <= MOST_SLANT)
}

/// `font-style`: upright, the italic face, or upright letters that lean by an angle.
pub(crate) fn font_style(value: &str) -> Translation {
    let parts = split_value(&value.to_lowercase());
    let words: Vec<&str> = parts.iter().map(String::as_str).collect();
    let (style, slant) = match words.as_slice() {
        [style @ ("normal" | "italic")] => (*style, None),
        [OBLIQUE_WORD] => ("italic", None),
        [OBLIQUE_WORD, angle] => {
            let slant = slant_of(angle).ok_or_else(|| unsupported(value, FONT_STYLES))?;
            let is_usual = (slant - OBLIQUE).abs() < f64::EPSILON;
            ("italic", (!is_usual).then_some(slant))
        }
        _ => return Err(unsupported(value, FONT_STYLES)),
    };
    let mut object = keys([(wire::FONT_STYLE, text(style))]);
    if let Some(slant) = slant {
        object.insert(wire::FONT_SLANT, WireValue::Number(slant));
    }

    Ok(object)
}

fn family_of(written: &str) -> String {
    let name = unquoted(written);
    let is_quoted = name.len() < js_trim(written).len();
    let lower = name.to_lowercase();
    let generic = GENERIC_FAMILIES.iter().find(|(name, _)| *name == lower);
    if let Some((_, family)) = generic {
        return (*family).to_owned();
    }

    let is_hosts = !is_quoted && HOST_FAMILIES.contains(&lower.as_str());
    if is_hosts {
        lower
    } else {
        string(written)
            .or_else(|| ident(written))
            .unwrap_or_else(|| name.to_owned())
    }
}

/// `font-family`: the families in the order they are tried; the host takes the first installed.
pub(crate) fn font_family(value: &str) -> Translation {
    let has_function = top_level_arguments(value)
        .iter()
        .any(|family| family.contains('(') && !family.starts_with(['"', '\'']));
    if has_function {
        return Err(format!(
            "\"{value}\" is not a list of families: put a name with a bracket in it in quotes"
        ));
    }

    let families: Vec<String> = top_level_arguments(value)
        .into_iter()
        .map(family_of)
        .collect();
    let first = families.first().cloned().unwrap_or_default();
    let is_plain = families.len() == 1 && !HOST_FAMILIES.contains(&first.as_str());
    let mut object = keys([(wire::FONT_FAMILY, text(first))]);
    if !is_plain {
        object.insert(wire::FONT_FAMILIES, WireValue::List(families));
    }

    Ok(object)
}

/// The size of a `font` part, and the line height written after a slash.
fn size_of(part: &str) -> (String, Option<String>) {
    let lower = part.to_lowercase();
    match lower.split_once('/') {
        Some((size, height)) => (size.to_owned(), Some(height.to_owned())),
        None => (lower, None),
    }
}

fn system_font(value: &str) -> Option<JsObject> {
    let lower = js_trim(value).to_lowercase();
    let (_, size) = SYSTEM_FONTS.iter().find(|(name, _)| *name == lower)?;
    Some(keys([
        (wire::FONT_FAMILY, WireValue::Null),
        (
            wire::FONT_SIZE,
            size.map_or(WireValue::Null, WireValue::Number),
        ),
        (wire::FONT_WEIGHT, WireValue::Null),
        (wire::FONT_STYLE, WireValue::Null),
    ]))
}

// One of the words before the size.
fn font_word(word: &str, above: FontAbove) -> Option<JsObject> {
    let is_slant = word.starts_with(OBLIQUE_WORD) || word == "italic";
    if is_slant {
        return font_style(word).ok();
    }

    match word {
        "normal" => Some(JsObject::new()),
        "small-caps" => Some(keys([(wire::FONT_CAPS, text(word))])),
        _ => weight_of(word, above)
            .map(|weight| keys([(wire::FONT_WEIGHT, WireValue::Number(weight))]))
            .or_else(|| {
                WIDTHS
                    .iter()
                    .find(|(name, _)| *name == word)
                    .map(|(_, width)| width_keys(*width))
            }),
    }
}

// The words before the size, an angle joined to the `oblique` it is of.
fn words_before(parts: &[String]) -> Vec<String> {
    let mut words: Vec<String> = Vec::new();
    for part in parts {
        let lower = part.to_lowercase();
        let is_angle = slant_of(&lower).is_some();
        let oblique = words
            .last_mut()
            .filter(|last| is_angle && *last == OBLIQUE_WORD);
        if let Some(oblique) = oblique {
            oblique.push(' ');
            oblique.push_str(&lower);
            continue;
        }

        words.push(lower);
    }

    words
}

/// `font`: a system font, or an optional style, weight and width, a size, then the families.
pub(crate) fn font_below(value: &str, above: FontAbove) -> Translation {
    if let Some(system) = system_font(value) {
        return Ok(system);
    }

    let unreadable = || {
        format!("\"{value}\" is not \"[italic] [<weight>] <size>px <family>\" (a line height goes after the size, as 14px/1.5)")
    };
    let parts = split_value(value);
    let is_size = |part: &String| size_in(&size_of(part).0, above).is_some_and(|size| size > 0.0);
    let size_at = parts.iter().position(is_size).ok_or_else(unreadable)?;
    let (before, rest) = parts.split_at(size_at);
    let [size, family @ ..] = rest else {
        return Err(unreadable());
    };
    // `14px / 1.5 serif` is as good as `14px/1.5 serif`
    let (size, family) = match family {
        [slash, height, family @ ..] if slash == "/" => (format!("{size}/{height}"), family),
        _ => (size.clone(), family),
    };
    if family.is_empty() {
        return Err(unreadable());
    }

    let mut object = font_family(&family.join(" "))?;
    let (size, height) = size_of(&size);
    let size = size_in(&size, above).ok_or_else(unreadable)?;
    if let Some(height) = height {
        object.assign(&line_height(&height)?);
    }

    object.insert(wire::FONT_SIZE, WireValue::Number(size));
    object.insert(wire::FONT_WEIGHT, WireValue::Number(NORMAL_WEIGHT));
    object.insert(wire::FONT_STYLE, text("normal"));
    for word in words_before(before) {
        object.assign(&font_word(&word, above).ok_or_else(unreadable)?);
    }

    Ok(object)
}

/// [`font_below`] a text of the IDE's own font.
pub(crate) fn font(value: &str) -> Translation {
    font_below(value, FontAbove::default())
}

/// `font-size-adjust`: which measure of the letters every font of the text should share.
pub(crate) fn font_size_adjust(value: &str) -> Translation {
    let parts = split_value(&value.to_lowercase());
    let words: Vec<&str> = parts.iter().map(String::as_str).collect();
    let (metric, amount) = match words.as_slice() {
        ["none"] => return Ok(keys([(wire::FONT_SIZE_ADJUST, WireValue::Null)])),
        [amount] => ("ex-height", *amount),
        [metric, amount] if ADJUST_METRICS.contains(metric) => (*metric, *amount),
        _ => return Err(unsupported(value, ADJUST_METRICS)),
    };
    let is_readable = amount == FROM_FONT || js_number(amount) >= 0.0;
    if !is_readable {
        return Err(format!(
            "\"{value}\" is not \"none\" or \"[<metric>] <number>\" or \"[<metric>] from-font\""
        ));
    }

    single(wire::FONT_SIZE_ADJUST, text(format!("{metric} {amount}")))
}

/// `font-synthesis`: what may be drawn from another face where the font has none of its own.
pub(crate) fn font_synthesis(value: &str) -> Translation {
    let parts = split_value(&value.to_lowercase());
    let is_none = parts.iter().map(String::as_str).eq(["none"]);
    let is_known = |part: &String| SYNTHESES.iter().any(|(word, _)| word == part);
    let is_readable = is_none || (!parts.is_empty() && parts.iter().all(is_known));
    if !is_readable {
        return Err(unsupported(value, &SYNTHESES.map(|(word, _)| word)));
    }

    Ok(keys(SYNTHESES.map(|(word, key)| {
        let is_allowed = parts.iter().any(|part| part == word);
        let written = if is_allowed {
            WireValue::Null
        } else {
            text("none")
        };
        (key, written)
    })))
}

/// `font-synthesis-weight`.
pub(crate) fn font_synthesis_weight(value: &str) -> Translation {
    choice(SYNTHESIS, wire::FONT_SYNTHESIS_WEIGHT, value)
}

/// `font-synthesis-style`.
pub(crate) fn font_synthesis_style(value: &str) -> Translation {
    choice(SYNTHESIS, wire::FONT_SYNTHESIS_STYLE, value)
}

/// `font-synthesis-small-caps`.
pub(crate) fn font_synthesis_caps(value: &str) -> Translation {
    choice(SYNTHESIS, wire::FONT_SYNTHESIS_CAPS, value)
}

/// `font-synthesis-position`.
pub(crate) fn font_synthesis_position(value: &str) -> Translation {
    choice(SYNTHESIS, wire::FONT_SYNTHESIS_POSITION, value)
}
