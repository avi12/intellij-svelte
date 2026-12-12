//! `@font-face`: a family name a plugin gives a font file of its own.

use crate::javascript::number::js_trim;
use crate::stylesheet::declarations::parse_declarations;
use crate::values::top_level_arguments;

const NORMAL_WEIGHT: u16 = 400;
const BOLD_WEIGHT: u16 = 700;
const URL_START: &str = "url(";
const UNREADABLE: [&str; 4] = [".woff", ".woff2", ".eot", "data:font/woff"];

/// One face of a family.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FontFace {
    /// The family name, lower case.
    pub family: String,
    /// What `src` points at: the path of a `.ttf` or `.otf` file, or a `data:` URI of one.
    pub source: String,
    /// The lightest weight the face is for.
    pub lightest: u16,
    /// The heaviest.
    pub heaviest: u16,
    /// `font-style: italic` or `oblique`.
    pub is_italic: bool,
}

fn unquoted(text: &str) -> &str {
    js_trim(text).trim_matches(['"', '\''])
}

fn url_of(item: &str) -> Option<&str> {
    let inside = js_trim(item).strip_prefix(URL_START)?;
    inside.split_once(')').map(|(url, _)| unquoted(url))
}

fn is_readable(url: &str) -> bool {
    let lower = url.to_lowercase();
    !UNREADABLE.iter().any(|kind| {
        if kind.starts_with('.') {
            lower.ends_with(kind)
        } else {
            lower.starts_with(kind)
        }
    })
}

fn weight_of(word: &str) -> Option<u16> {
    match word {
        "normal" => Some(NORMAL_WEIGHT),
        "bold" => Some(BOLD_WEIGHT),
        number => number.parse().ok(),
    }
}

/// Reads the body of an `@font-face`, or why it is skipped.
pub(crate) fn read_font_face(body: &str) -> Result<FontFace, String> {
    let declarations = parse_declarations(body);
    let find = |wanted: &str| {
        declarations
            .iter()
            .rev()
            .find(|declaration| declaration.property == wanted)
            .map(|declaration| js_trim(&declaration.value))
    };
    let (Some(family), Some(src)) = (find("font-family"), find("src")) else {
        return Err("it needs a font-family and a src url()".to_owned());
    };

    let mut urls = top_level_arguments(src).into_iter().filter_map(url_of);
    let source = urls
        .find(|url| is_readable(url))
        .ok_or("Swing reads TrueType and OpenType only: name a .ttf or .otf file in src")?;
    let mut weights = find("font-weight")
        .into_iter()
        .flat_map(str::split_whitespace)
        .filter_map(weight_of);
    let lightest = weights.next().unwrap_or(NORMAL_WEIGHT);
    Ok(FontFace {
        family: unquoted(family).to_lowercase(),
        source: source.to_owned(),
        lightest,
        heaviest: weights.next().unwrap_or(lightest),
        is_italic: find("font-style").is_some_and(|style| style != "normal"),
    })
}

/// The face of `family` closest to what is asked: the right slant first, then the nearest weight.
/// A later face of equal standing wins, as a later rule does.
pub(crate) fn best_face<'a>(
    faces: &'a [FontFace],
    family: &str,
    weight: u16,
    is_italic: bool,
) -> Option<&'a FontFace> {
    let family = family.to_lowercase();
    faces
        .iter()
        .rev()
        .filter(|face| face.family == family)
        .min_by_key(|face| {
            let below = face.lightest.saturating_sub(weight);
            let above = weight.saturating_sub(face.heaviest);
            (face.is_italic != is_italic, below.max(above))
        })
}
