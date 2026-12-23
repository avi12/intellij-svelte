//! The pictures a value can name: a file, a gradient, and those made of other pictures.

pub(crate) mod gradient;
mod ramp;

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::color::argb;
use crate::values::evaluate::{close_paren_of, name_end, top_level_arguments};
use crate::values::read::{number_or_percentage, percentage, resolution, string};
use crate::values::translate::boxes::filter::filter_steps;
use crate::values::translate::images::gradient::gradient;
use crate::values::translate::shapes::tagged;
use crate::values::value::{parse_color, split_value};

const NONE: &str = "none";
const PERCENT: f64 = 100.0;
const PICTURE_TYPES: [&str; 6] = [
    "data:image/svg+xml;base64,",
    "data:image/png;base64,",
    "data:image/jpeg;base64,",
    "data:image/jpg;base64,",
    "data:image/gif;base64,",
    "data:image/bmp;base64,",
];
/// What `type()` may name for the host to pick that picture of an `image-set()`.
const READ_TYPES: [&str; 6] = [
    "image/svg+xml",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/gif",
    "image/bmp",
];
const FUNCTIONS: [&str; 4] = ["url", "image-set", "cross-fade", "filter"];

/// A name and what is in its parentheses, when that is all the text is.
pub(crate) fn whole_call(written: &str) -> Option<(String, &str)> {
    let open = name_end(written);
    let is_call =
        written.get(open..)?.starts_with('(') && close_paren_of(written, open) + 1 == written.len();
    if !is_call {
        return None;
    }

    let name = written.get(..open)?.to_lowercase();
    let name = name.strip_prefix("-webkit-").unwrap_or(&name).to_owned();
    Some((name, written.get(open + 1..written.len() - 1)?))
}

/// Whether a word names a picture, or says there is none.
pub(crate) fn is_image_word(word: &str) -> bool {
    let is_named = whole_call(word)
        .is_some_and(|(name, _)| FUNCTIONS.contains(&name.as_str()) || name.ends_with("gradient"));
    is_named || word.eq_ignore_ascii_case(NONE)
}

/// Why no picture can come of this value here, `None` when one may.
pub(crate) fn impossible_image(value: &str) -> Option<&'static str> {
    let lower = value.to_lowercase();
    let is_worklet = lower.contains("paint(");
    if is_worklet {
        return Some("a paint worklet is a script a browser runs: draw it in a <canvas>, or write the picture as a gradient or an SVG file");
    }

    let is_element = lower.contains("element(");
    if is_element {
        return Some("there is no page whose elements could be used as a picture: use a <canvas> or an SVG file");
    }

    let is_fragment =
        lower.contains("url(#") || lower.contains("url(\"#") || lower.contains("url('#");
    if is_fragment {
        return Some("there is no document whose SVG elements url(#...) could name: use clip-path shapes, mask-image with a picture, or the filter functions");
    }

    let is_request = ["crossorigin(", "integrity(", "referrerpolicy("]
        .iter()
        .any(|modifier| lower.contains(modifier));
    is_request.then_some("a stylesheet's pictures are the plugin's own files, so nothing is requested that such a modifier could change: write the url() alone")
}

/// The `data:` URI the host reads a picture from, given its whole `url(...)`.
pub(crate) fn picture_uri(written: &str) -> Result<String, String> {
    let inner = whole_call(js_trim(written)).map_or("", |(_, inner)| inner);
    let address = js_trim(inner).trim_matches(['"', '\'']);
    let is_picture = PICTURE_TYPES
        .iter()
        .any(|prefix| address.starts_with(prefix));
    if is_picture {
        return Ok(address.to_owned());
    }

    Err(format!(
        "\"{written}\" cannot be loaded: name a file of the plugin or a base64 data: URI (png, jpeg, gif, bmp or svg)"
    ))
}

// `url(a.png) 2x type("image/png")`, `None` when its type is one the host does not read.
fn option(item: &str) -> Result<Option<WireValue>, String> {
    let words = split_value(item);
    let unreadable =
        || format!("\"{item}\" is not a picture and its resolution, as url(big.png) 2x");
    let [first, rest @ ..] = words.as_slice() else {
        return Err(unreadable());
    };
    let picture = match string(first) {
        Some(address) => image(&format!("url(\"{address}\")"))?,
        None => image(first)?,
    };
    let mut density = 1.0;
    for word in rest {
        if let Some(found) = resolution(word).filter(|found| *found > 0.0) {
            density = found;
            continue;
        }

        let named = whole_call(word)
            .filter(|(name, _)| name == "type")
            .and_then(|(_, inner)| string(js_trim(inner)))
            .ok_or_else(unreadable)?;
        if !READ_TYPES.contains(&named.to_lowercase().as_str()) {
            return Ok(None);
        }
    }

    Ok(Some(tagged(
        "option",
        vec![
            ("image", picture),
            ("resolution", WireValue::Number(density)),
        ],
    )))
}

fn image_set(inner: &str) -> Result<WireValue, String> {
    let options = top_level_arguments(inner)
        .into_iter()
        .map(option)
        .collect::<Result<Vec<_>, String>>()?;
    let options = options.into_iter().flatten().collect();
    Ok(tagged(
        "image-set",
        vec![("options", WireValue::Array(options))],
    ))
}

// One picture or color of a `cross-fade()`, with the percentage written beside it.
fn faded(item: &str) -> Result<(WireValue, Option<f64>), String> {
    let mut found = None;
    let mut share = None;
    for word in split_value(item) {
        if let Some(written) = percentage(&word) {
            share = Some(written / PERCENT);
        } else if let Some(color) = parse_color(&word).and_then(|color| argb(&color)) {
            found = Some(tagged(
                "color",
                vec![("color", WireValue::Number(f64::from(color)))],
            ));
        } else {
            found = Some(image(&word)?);
        }
    }

    found
        .map(|picture| (picture, share))
        .ok_or_else(|| format!("\"{item}\" names no picture or color to fade"))
}

// The first form of browsers, `cross-fade(from, to, 25%)`, is the second with one share.
fn cross_fade(written: &str, inner: &str) -> Result<WireValue, String> {
    let items = top_level_arguments(inner);
    let mut parts = Vec::new();
    match items.as_slice() {
        [from, to, share] if number_or_percentage(share).is_some() => {
            let share = number_or_percentage(share).unwrap_or_default();
            parts.push((faded(from)?.0, Some(1.0 - share)));
            parts.push((faded(to)?.0, Some(share)));
        }
        _ => {
            for item in &items {
                parts.push(faded(item)?);
            }
        }
    }

    let is_out_of_range = parts
        .iter()
        .any(|(_, share)| share.is_some_and(|share| !(0.0..=1.0).contains(&share)));
    if is_out_of_range {
        return Err(format!("\"{written}\" has a share below 0% or above 100%"));
    }

    // What is left out shares what the written ones leave
    let known: f64 = parts.iter().filter_map(|(_, share)| *share).sum();
    let unknown = parts.iter().filter(|(_, share)| share.is_none()).count();
    let count = u32::try_from(unknown).map_or(1.0, f64::from).max(1.0);
    let rest = (1.0 - known).max(0.0) / count;
    let written_parts = parts
        .into_iter()
        .map(|(picture, share)| {
            tagged(
                "part",
                vec![
                    ("image", picture),
                    ("share", WireValue::Number(share.unwrap_or(rest))),
                ],
            )
        })
        .collect();
    Ok(tagged(
        "cross-fade",
        vec![("parts", WireValue::Array(written_parts))],
    ))
}

fn filtered(written: &str, inner: &str) -> Result<WireValue, String> {
    let unreadable = || format!("\"{written}\" is not filter(<picture>, <filter functions>)");
    let [source, functions] = top_level_arguments(inner)[..] else {
        return Err(unreadable());
    };
    let steps = filter_steps(&functions.to_lowercase()).ok_or_else(unreadable)?;
    Ok(tagged(
        "filter",
        vec![
            ("image", image(source)?),
            ("filters", WireValue::Array(steps)),
        ],
    ))
}

/// A picture, `Null` for `none`.
pub(crate) fn image(written: &str) -> Result<WireValue, String> {
    let trimmed = js_trim(written);
    if trimmed.eq_ignore_ascii_case(NONE) {
        return Ok(WireValue::Null);
    }

    if let Some(reason) = impossible_image(trimmed) {
        return Err(format!("\"{written}\" cannot work here: {reason}"));
    }

    let Some((name, inner)) = whole_call(trimmed) else {
        return Err(format!(
            "\"{written}\" is not \"none\", url(), image-set(), cross-fade(), filter() or a gradient"
        ));
    };
    match name.as_str() {
        "url" => picture_uri(trimmed).map(|uri| tagged("url", vec![("uri", WireValue::Text(uri))])),
        "image-set" => image_set(inner),
        "cross-fade" => cross_fade(written, inner),
        "filter" => filtered(written, inner),
        _ => gradient(&trimmed.to_lowercase()).ok_or_else(|| {
            format!(
                "\"{written}\" is not \"none\", url(data:...) or a linear, radial or conic gradient"
            )
        }),
    }
}
