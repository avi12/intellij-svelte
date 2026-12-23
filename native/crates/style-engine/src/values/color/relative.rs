//! Relative colors, `rgb(from red r g b / 50%)`: the origin's channels, named, in a new color.

use crate::javascript::number::js_trim;
use crate::values::color::parse::{
    color_of, from_channels, function_space, named_space, words, Written,
};
use crate::values::color::space::Space;
use crate::values::color::{Color, BYTE};

const ALPHA: &str = "alpha";
const PERCENT: f64 = 100.0;

// The names a space gives its channels, and what a channel of 1 is in the numbers the function takes.
fn names_of(space: Space, is_bytes: bool) -> [(&'static str, f64); 3] {
    match space {
        Space::Hsl => [("h", 1.0), ("s", PERCENT), ("l", PERCENT)],
        Space::Hwb => [("h", 1.0), ("w", PERCENT), ("b", PERCENT)],
        Space::Lab | Space::Oklab => [("l", 1.0), ("a", 1.0), ("b", 1.0)],
        Space::Lch | Space::Oklch => [("l", 1.0), ("c", 1.0), ("h", 1.0)],
        Space::XyzD50 | Space::XyzD65 => [("x", 1.0), ("y", 1.0), ("z", 1.0)],
        _ if is_bytes => [("r", BYTE), ("g", BYTE), ("b", BYTE)],
        _ => [("r", 1.0), ("g", 1.0), ("b", 1.0)],
    }
}

fn made(origin: Color, space: Space, is_bytes: bool, body: &str) -> Option<Color> {
    let origin = origin.converted(space);
    let alpha = origin.alpha.unwrap_or_default();
    let mut names: Vec<(&str, f64)> = names_of(space, is_bytes)
        .into_iter()
        .zip(origin.values())
        .map(|((name, whole), channel)| (name, channel * whole))
        .collect();
    names.push((ALPHA, alpha));
    let written = Written::read(body)?;
    let is_kept = written.alpha.is_none();
    let color = from_channels(space, is_bytes, &written, &names)?;
    Some(if is_kept {
        color.with_alpha(origin.alpha)
    } else {
        color
    })
}

// The origin, and what is written after it.
fn origin_of(text: &str) -> Option<(Color, &str)> {
    let first = words(text).into_iter().next()?;
    let start = text.find(first)?;
    Some((color_of(first)?, text.get(start + first.len()..)?))
}

/// The color of a function (lower case) written with `from`; `text` is what follows that word.
pub(super) fn relative_color(function: &str, text: &str) -> Option<Color> {
    let (origin, rest) = origin_of(text)?;
    let is_named = function == "color";
    if is_named {
        let space = words(rest).into_iter().next()?;
        let start = rest.find(space)?;
        return made(
            origin,
            named_space(space)?,
            false,
            rest.get(start + space.len()..)?,
        );
    }

    let (space, is_bytes) = function_space(function)?;
    made(origin, space, is_bytes, rest)
}

/// `alpha(from <color> / <alpha>)`: the color with another alpha.
pub(super) fn relative_alpha(text: &str) -> Option<Color> {
    let (origin, rest) = origin_of(text)?;
    let rest = js_trim(rest);
    if rest.is_empty() {
        return Some(origin);
    }

    let written = Written {
        channels: ["0"; 3],
        alpha: Some(js_trim(rest.strip_prefix('/')?)),
    };
    let names = [(ALPHA, origin.alpha.unwrap_or_default())];
    let read = from_channels(Space::Srgb, true, &written, &names)?;
    Some(origin.with_alpha(read.alpha))
}
