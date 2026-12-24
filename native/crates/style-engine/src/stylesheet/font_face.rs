//! `@font-face`: a family name a plugin gives a font file of its own.

use crate::javascript::number::js_trim;
use crate::stylesheet::declarations::parse_declarations;
use crate::values::read::{angle, percentage};
use crate::values::{
    feature_tags, font_width_percent, split_value, string_or_name, top_level_arguments,
};

const NORMAL_WEIGHT: u16 = 400;
const BOLD_WEIGHT: u16 = 700;
const MEDIUM_WEIGHT: u16 = 500;
const NORMAL_WIDTH: f64 = 100.0;
const PERCENT: f64 = 100.0;
const HEX: u32 = 16;
const LAST_CHARACTER: u32 = 0x10_ffff;
/// The endings of the files, and the words of `format()`, that Java can read a font from.
const READABLE: [&str; 6] = [".ttf", ".otf", ".ttc", ".otc", ".woff", ".woff2"];
const READABLE_FORMATS: [&str; 5] = ["truetype", "opentype", "collection", "woff", "woff2"];
const READABLE_DATA: [&str; 4] = [
    "data:font/",
    "data:application/font",
    "data:application/x-font",
    "data:application/octet-stream",
];
const UNREADABLE_DATA: [&str; 2] = ["svg", "embedded-opentype"];
/// What `tech()` may ask of a font that is drawn here.
const TECHS: [&str; 6] = [
    "variations",
    "features-opentype",
    "color-colrv0",
    "palettes",
    "incremental",
    "avar2",
];
const DESCRIPTORS: [&str; 5] = [
    // A font is a file of the plugin, so it is there before the first text is drawn.
    "font-display",
    // Left out of the CSS since, and never read by a browser.
    "font-variant",
    "font-language-override",
    "speak-as",
    "font-synthesis",
];

/// Characters from one to another, both included.
type Characters = (u32, u32);

/// One face of a family.
#[derive(Debug, Clone, PartialEq)]
pub struct FontFace {
    /// The family name, lower case.
    pub family: String,
    /// What `src` points at: the path of a font file, or a `data:` URI of one. `None` when it
    /// only names fonts that may be installed.
    pub source: Option<String>,
    /// The installed fonts of `local()`, each better than the file when it is there.
    pub locals: Vec<String>,
    /// The lightest weight the face is for.
    pub lightest: u16,
    /// The heaviest.
    pub heaviest: u16,
    /// `font-style: italic` or `oblique`.
    pub is_italic: bool,
    /// The narrowest and the widest `font-width` the face is for, in percent.
    pub widths: (f64, f64),
    /// The characters it is for, empty for all of them.
    pub characters: Vec<(u32, u32)>,
    /// How far the font reaches above the line, below it and between lines, in shares of its size.
    pub metrics: Metrics,
    /// `size-adjust`: what the size is multiplied by.
    pub size_adjust: Option<f64>,
    /// `font-feature-settings`, as `smcp=1`.
    pub features: Vec<String>,
    /// `font-variation-settings`, as `wght=550`.
    pub variations: Vec<String>,
}

/// What `ascent-override`, `descent-override` and `line-gap-override` say, `None` for the font's own.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct Metrics {
    /// Above the baseline.
    pub ascent: Option<f64>,
    /// Below it.
    pub descent: Option<f64>,
    /// Between lines.
    pub line_gap: Option<f64>,
}

impl FontFace {
    /// Whether the host needs more of the face than its file.
    pub(crate) fn is_plain(&self) -> bool {
        self.locals.is_empty()
            && self.characters.is_empty()
            && self.metrics == Metrics::default()
            && self.size_adjust.is_none()
            && self.features.is_empty()
            && self.variations.is_empty()
            && self.lightest == self.heaviest
    }
}

// The function an item starts with and what is inside it.
fn call_of(word: &str) -> Option<(String, &str)> {
    let (name, inside) = word.strip_suffix(')')?.split_once('(')?;
    Some((name.to_lowercase(), js_trim(inside)))
}

fn unquoted(text: &str) -> String {
    let trimmed = js_trim(text);
    string_or_name(trimmed).unwrap_or_else(|| trimmed.to_owned())
}

fn has_readable_name(address: &str) -> bool {
    let lower = address.to_lowercase();
    if lower.starts_with("data:") {
        let is_font = READABLE_DATA.iter().any(|kind| lower.starts_with(kind));
        let head = lower
            .split_once(',')
            .map_or(lower.as_str(), |(head, _)| head);
        return is_font && !UNREADABLE_DATA.iter().any(|kind| head.contains(kind));
    }

    let path = lower.split(['?', '#']).next().unwrap_or_default();
    READABLE.iter().any(|ending| path.ends_with(ending))
}

// Whether a hint (`format("woff2")`, `tech(variations)`) names what can be read.
fn is_readable_hint(word: &str) -> bool {
    let Some((name, inside)) = call_of(word) else {
        return false;
    };
    let asked: Vec<String> = top_level_arguments(inside)
        .into_iter()
        .map(|part| unquoted(part).to_lowercase())
        .collect();
    match name.as_str() {
        "format" => asked.iter().all(|format| {
            let format = format.strip_suffix("-variations").unwrap_or(format);
            READABLE_FORMATS.contains(&format)
        }),
        "tech" => asked.iter().all(|tech| TECHS.contains(&tech.as_str())),
        _ => false,
    }
}

enum Source {
    File(String),
    Local(String),
}

// One item of `src`, `None` for one that cannot be read, which a browser passes over too.
fn source_of(item: &str) -> Option<Source> {
    let parts = split_value(item);
    let (first, hints) = parts.split_first()?;
    let (name, inside) = call_of(first)?;
    let is_installed = name == "local";
    if is_installed {
        return Some(Source::Local(unquoted(inside)));
    }

    let address = unquoted_address(inside);
    let is_usable = name == "url" && hints.iter().all(|hint| is_readable_hint(hint));
    let has_format = hints.iter().any(|hint| hint.starts_with("format("));
    (is_usable && (has_format || has_readable_name(&address))).then_some(Source::File(address))
}

fn unquoted_address(inside: &str) -> String {
    inside.trim_matches(['"', '\'']).to_owned()
}

fn weight_of(word: &str) -> Option<u16> {
    match word {
        "normal" => Some(NORMAL_WEIGHT),
        "bold" => Some(BOLD_WEIGHT),
        number => number.parse().ok(),
    }
}

// `U+26`, `U+0-7F`, `U+4??`
fn characters_of(item: &str) -> Option<Characters> {
    let digits = item.strip_prefix(['U', 'u'])?.strip_prefix('+')?;
    let read = |text: &str| u32::from_str_radix(text, HEX).ok();
    let (first, last) = match digits.split_once('-') {
        Some((first, last)) => (read(first)?, read(last)?),
        None => (
            read(&digits.replace('?', "0"))?,
            read(&digits.replace('?', "F"))?,
        ),
    };
    (first <= last && last <= LAST_CHARACTER).then_some((first, last))
}

// A share of the size: a percentage, or `normal` for the font's own.
fn read_share(share: &mut Option<f64>, value: &str) -> Option<()> {
    let is_own = value == "normal";
    *share = if is_own {
        None
    } else {
        Some(percentage(value).filter(|share| *share >= 0.0)? / PERCENT)
    };
    Some(())
}

fn is_slanted(value: &str) -> Option<bool> {
    let parts = split_value(value);
    let words: Vec<&str> = parts.iter().map(String::as_str).collect();
    match words.as_slice() {
        ["normal"] => Some(false),
        ["italic" | "oblique"] => Some(true),
        // `oblique 0deg 12deg` is a face for upright letters too.
        ["oblique", first] => Some(angle(first)? > 0.0),
        ["oblique", first, last] => {
            let (first, last) = (angle(first)?, angle(last)?);
            Some(first > 0.0 || last > 0.0)
        }
        _ => None,
    }
}

/// Reads one descriptor into the face, `None` when its value is not one it takes.
fn read_descriptor(face: &mut FontFace, name: &str, value: &str) -> Option<()> {
    let lower = value.to_lowercase();
    match name {
        "font-family" | "src" => {}
        "font-weight" => {
            let weights: Vec<u16> = lower
                .split_whitespace()
                .map(weight_of)
                .collect::<Option<_>>()?;
            let first = *weights.first()?;
            let last = weights.get(1).copied().unwrap_or(first);
            (face.lightest, face.heaviest) = (first.min(last), first.max(last));
        }
        "font-width" | "font-stretch" => {
            let widths: Vec<f64> = lower
                .split_whitespace()
                .map(font_width_percent)
                .collect::<Option<_>>()?;
            let first = *widths.first()?;
            let last = widths.get(1).copied().unwrap_or(first);
            face.widths = (first.min(last), first.max(last));
        }
        "font-style" => face.is_italic = is_slanted(&lower)?,
        "unicode-range" => {
            face.characters = top_level_arguments(value)
                .into_iter()
                .map(characters_of)
                .collect::<Option<_>>()?;
        }
        "ascent-override" => read_share(&mut face.metrics.ascent, &lower)?,
        "descent-override" => read_share(&mut face.metrics.descent, &lower)?,
        "line-gap-override" => read_share(&mut face.metrics.line_gap, &lower)?,
        "size-adjust" => face.size_adjust = Some(percentage(&lower)? / PERCENT),
        "font-feature-settings" if lower == "normal" => face.features.clear(),
        "font-feature-settings" => face.features = feature_tags(value, false)?,
        "font-variation-settings" if lower == "normal" => face.variations.clear(),
        "font-variation-settings" => face.variations = feature_tags(value, true)?,
        _ => return DESCRIPTORS.contains(&name).then_some(()),
    }

    Some(())
}

/// Reads the body of an `@font-face`: the face, and what is wrong with the rest of it. Without a
/// family or a font it can read there is no face.
pub(crate) fn read_font_face(body: &str) -> (Option<FontFace>, Vec<String>) {
    let declarations = parse_declarations(body);
    let find = |wanted: &str| {
        declarations
            .iter()
            .rev()
            .find(|declaration| declaration.property == wanted)
            .map(|declaration| js_trim(&declaration.value))
    };
    let (Some(family), Some(src)) = (find("font-family"), find("src")) else {
        return (
            None,
            vec!["it needs a font-family and a src url()".to_owned()],
        );
    };

    let sources: Vec<Source> = top_level_arguments(src)
        .into_iter()
        .filter_map(source_of)
        .collect();
    let file = sources.iter().find_map(|source| match source {
        Source::File(address) => Some(address.clone()),
        Source::Local(_) => None,
    });
    // A font named after the file is only looked for when the file cannot be read.
    let locals: Vec<String> = sources
        .iter()
        .map_while(|source| match source {
            Source::Local(name) => Some(name.clone()),
            Source::File(_) => None,
        })
        .collect();
    let has_nothing = file.is_none() && locals.is_empty();
    if has_nothing {
        return (
            None,
            vec![
                "Swing draws TrueType and OpenType fonts: name a .ttf, .otf, .woff or .woff2 file in src"
                    .to_owned(),
            ],
        );
    }

    let mut face = FontFace {
        family: unquoted(family).to_lowercase(),
        source: file,
        locals,
        lightest: NORMAL_WEIGHT,
        heaviest: NORMAL_WEIGHT,
        is_italic: false,
        widths: (NORMAL_WIDTH, NORMAL_WIDTH),
        characters: Vec::new(),
        metrics: Metrics::default(),
        size_adjust: None,
        features: Vec::new(),
        variations: Vec::new(),
    };
    let mut wrong = Vec::new();
    for declaration in &declarations {
        let (name, value) = (declaration.property.as_str(), js_trim(&declaration.value));
        if read_descriptor(&mut face, name, value).is_none() {
            wrong.push(format!("\"{name}: {value}\" is not a descriptor it reads"));
        }
    }

    (Some(face), wrong)
}

/// What of a family's faces suits a text.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Wanted {
    pub(crate) weight: u16,
    pub(crate) is_italic: bool,
    pub(crate) width: f64,
}

// How far a weight is from a face, by the order CSS looks: a normal weight first tries the ones up
// to 500, a light one the lighter ones, a bold one the heavier ones.
fn weight_distance(face: &FontFace, weight: u16) -> (u8, u16) {
    let below = weight.saturating_sub(face.heaviest);
    let above = face.lightest.saturating_sub(weight);
    let is_within = below == 0 && above == 0;
    if is_within {
        return (0, 0);
    }

    let is_middle = (NORMAL_WEIGHT..=MEDIUM_WEIGHT).contains(&weight);
    let is_first = if is_middle {
        above > 0 && face.lightest <= MEDIUM_WEIGHT
    } else {
        (weight < NORMAL_WEIGHT) == (below > 0)
    };
    let is_last = is_middle && above > 0;
    let tier = u8::from(!is_first) + u8::from(!is_first && is_last);
    (tier, below.max(above))
}

// Narrower faces first for a narrow text, wider ones first for a wide one.
fn width_distance(face: &FontFace, width: f64) -> (u8, f64) {
    let (narrowest, widest) = face.widths;
    let (below, above) = ((width - widest).max(0.0), (narrowest - width).max(0.0));
    let is_inside = below == 0.0 && above == 0.0;
    if is_inside {
        return (0, 0.0);
    }

    let is_first = (width <= NORMAL_WIDTH) == (below > 0.0);
    (if is_first { 1 } else { 2 }, below.max(above))
}

/// The faces of `family` closest to what is asked, one for each set of characters: the right width,
/// then the right slant, then the nearest weight. A later face of equal standing wins, as a later
/// rule does, and comes first.
pub(crate) fn best_faces<'a>(
    faces: &'a [FontFace],
    family: &str,
    wanted: Wanted,
) -> Vec<&'a FontFace> {
    let family = family.to_lowercase();
    let mut best: Vec<&FontFace> = Vec::new();
    for face in faces.iter().rev().filter(|face| face.family == family) {
        let rival = best
            .iter_mut()
            .find(|found| found.characters == face.characters);
        let Some(rival) = rival else {
            best.push(face);
            continue;
        };

        let standing = |face: &FontFace| {
            let (width_tier, width) = width_distance(face, wanted.width);
            let is_wrong_slant = face.is_italic != wanted.is_italic;
            (
                width_tier,
                width,
                is_wrong_slant,
                weight_distance(face, wanted.weight),
            )
        };
        let is_better = standing(face)
            .partial_cmp(&standing(rival))
            .is_some_and(std::cmp::Ordering::is_lt);
        if is_better {
            *rival = face;
        }
    }

    best
}

#[cfg(test)]
mod tests {
    use super::*;

    fn face(body: &str) -> FontFace {
        read_font_face(body).0.expect(body)
    }

    #[test]
    fn takes_the_first_font_it_can_read() {
        let source = |written: &str| face(&format!("font-family: x; src: {written}")).source;
        assert_eq!(
            source("url(a.eot), url('b.woff2')").as_deref(),
            Some("b.woff2")
        );
        assert_eq!(
            source("url(a.svg) format('svg'), url(b?v=1) format(\"woff\") tech(variations)")
                .as_deref(),
            Some("b?v=1")
        );
        assert_eq!(
            source("url(a.ttf) tech(color-svg), url(c.otf)").as_deref(),
            Some("c.otf")
        );
        let local = face("font-family: x; src: local(\"Inter\"), url(b.ttf)");
        assert_eq!(local.locals, ["Inter"]);
        assert!(read_font_face("font-family: x; src: url(a.eot)")
            .0
            .is_none());
        assert!(read_font_face("src: url(a.ttf)").0.is_none());
    }

    #[test]
    fn reads_every_descriptor() {
        let found = face(
            "font-family: X; src: url(a.ttf); font-weight: 200 900; font-stretch: 75% 125%;
             font-style: oblique 0deg 10deg; unicode-range: U+0-7F, u+4??; ascent-override: 90%;
             descent-override: normal; size-adjust: 110%; font-display: swap;
             font-feature-settings: \"ss01\"; font-variation-settings: \"opsz\" 12",
        );
        assert_eq!((found.lightest, found.heaviest), (200, 900));
        assert_eq!(found.widths, (75.0, 125.0));
        assert!(found.is_italic);
        assert_eq!(found.characters, [(0, 0x7f), (0x400, 0x4ff)]);
        assert_eq!(found.metrics.ascent, Some(0.9));
        assert_eq!(found.size_adjust, Some(1.1));
        assert_eq!(found.features, ["ss01=1"]);
        assert_eq!(found.variations, ["opsz=12"]);
        let (_, wrong) = read_font_face("font-family: x; src: url(a.ttf); font-wight: 3");
        assert_eq!(wrong.len(), 1);
    }

    #[test]
    fn matches_a_weight_as_css_does() {
        let nearest = |weights: &[u16], wanted: u16| {
            let faces: Vec<FontFace> = weights
                .iter()
                .map(|weight| {
                    face(&format!(
                        "font-family: x; src: url(a.ttf); font-weight: {weight}"
                    ))
                })
                .collect();
            let wanted = Wanted {
                weight: wanted,
                is_italic: false,
                width: NORMAL_WIDTH,
            };
            best_faces(&faces, "X", wanted)
                .first()
                .map(|found| found.lightest)
        };
        assert_eq!(nearest(&[300, 500, 700], 400), Some(500));
        assert_eq!(nearest(&[300, 600], 400), Some(300));
        assert_eq!(nearest(&[100, 400], 300), Some(100));
        assert_eq!(nearest(&[400, 900], 600), Some(900));
        assert_eq!(nearest(&[400, 500], 700), Some(500));
    }
}
