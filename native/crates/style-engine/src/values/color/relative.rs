//! Relative colors, `rgb(from red r g b / 50%)`: the origin's channels, named, in a new color.

use std::fmt::Write;

use crate::values::color::function::function_color;
use crate::values::color::space::{from_srgb, space_of, Space};
use crate::values::{channels_of, evaluate_value, split_value};

const ORIGIN: &str = "from";
const ALPHA: &str = "alpha";
const BYTE: f64 = 255.0;
const PERCENT: f64 = 100.0;

// The names a function gives the three channels, and what a value of 1 in sRGB's own terms is in
// the numbers the function takes.
fn channels(space: Space, origin: [f64; 3]) -> [(&'static str, f64); 3] {
    let [first, second, third] = from_srgb(space, origin);
    match space {
        Space::Hsl => [
            ("h", first),
            ("s", second * PERCENT),
            ("l", third * PERCENT),
        ],
        Space::Hwb => [
            ("h", first),
            ("w", second * PERCENT),
            ("b", third * PERCENT),
        ],
        Space::Lab | Space::Oklab => [("l", first), ("a", second), ("b", third)],
        Space::Lch | Space::Oklch => [("l", first), ("c", second), ("h", third)],
        Space::Srgb | Space::SrgbLinear | Space::DisplayP3 => {
            [("r", first), ("g", second), ("b", third)]
        }
    }
}

// The word with each channel name written as its number, then worked out.
fn filled(word: &str, names: &[(&str, f64)]) -> String {
    let mut out = String::with_capacity(word.len());
    let mut name = String::new();
    // The space after the last character flushes the last name.
    for character in word.chars().chain([' ']) {
        let is_character_character_name =
            character.is_ascii_alphabetic() || (character == '-' && !name.is_empty());
        if is_character_character_name {
            name.push(character);
            continue;
        }

        match names.iter().find(|(found, _)| *found == name) {
            Some((_, number)) => {
                // Writing to a String cannot fail.
                if write!(out, "{number:.5}").is_err() {
                    break;
                }
            }
            None => out.push_str(&name),
        }

        name.clear();
        out.push(character);
    }

    out.pop();
    evaluate_value(&out, false)
}

/// The sRGB and the alpha (0 to 1) of a lower case color function written with `from`, `None` when
/// it is not one or cannot be read.
pub(crate) fn relative_color(value: &str) -> Option<([f64; 3], f64)> {
    let (function, rest) = value.split_once('(')?;
    let words = split_value(rest.strip_suffix(')')?);
    let mut words = words.iter().map(String::as_str);
    let is_words_next_origin_unmatched = words.next()? != ORIGIN;
    if is_words_next_origin_unmatched {
        return None;
    }

    let [red, green, blue, opacity] = channels_of(words.next()?)?;
    let (space, written) = match function {
        "rgb" | "rgba" => (Space::Srgb, None),
        "color" => {
            let name = words.next()?;
            (space_of(name)?, Some(name))
        }
        "hsla" => (Space::Hsl, None),
        other => (space_of(other)?, None),
    };
    let is_bytes = matches!(function, "rgb" | "rgba");
    let scale = if is_bytes { BYTE } else { 1.0 };
    let origin = [red, green, blue].map(|channel| channel / BYTE);
    let mut names = channels(space, origin)
        .map(|(name, number)| (name, number * scale))
        .to_vec();
    let alpha = opacity / BYTE;
    names.push((ALPHA, alpha));
    let rest: Vec<&str> = words.filter(|word| *word != "/").collect();
    let (first, second, third, given) = match rest.as_slice() {
        [first, second, third] => (first, second, third, None),
        [first, second, third, given] => (first, second, third, Some(given)),
        _ => return None,
    };
    let channels = [first, second, third].map(|word| filled(word, &names));
    let given = given.map_or_else(|| format!("{alpha:.5}"), |word| filled(word, &names));
    let body = channels.join(" ");
    if is_bytes {
        let parsed = channels.map(|channel| match channel.strip_suffix('%') {
            Some(share) => share.parse::<f64>().ok().map(|share| share / PERCENT),
            None => channel.parse::<f64>().ok().map(|byte| byte / BYTE),
        });
        let [Some(red), Some(green), Some(blue)] = parsed else {
            return None;
        };

        let (_, alpha) = function_color(&format!("color(srgb 0 0 0 / {given})"))?;
        return Some((
            [red, green, blue].map(|channel| channel.clamp(0.0, 1.0)),
            alpha,
        ));
    }

    let name = written.map_or_else(|| function.to_owned(), |space| format!("color({space}"));
    let call = if written.is_some() {
        format!("{name} {body} / {given})")
    } else {
        format!("{name}({body} / {given})")
    };
    function_color(&call)
}
