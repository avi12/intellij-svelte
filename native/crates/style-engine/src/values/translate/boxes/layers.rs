//! What a layer of a background and one of a mask have in common: how the picture is placed, sized
//! and repeated, each written as a list with one entry per layer.

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::evaluate::top_level_arguments;
use crate::values::read::length_percentage;
use crate::values::translate::images::image;
use crate::values::translate::position::position;
use crate::values::translate::shapes::{measured_size, point, tagged, text};
use crate::values::translate::single;
use crate::values::value::split_value;
use crate::values::Translation;

const AUTO: &str = "auto";
const COVER: &str = "cover";
const CONTAIN: &str = "contain";
const REPEAT_X: &str = "repeat-x";
const REPEAT_Y: &str = "repeat-y";
const REPEAT: &str = "repeat";
const NO_REPEAT: &str = "no-repeat";
const REPEAT_STYLES: [&str; 4] = [REPEAT, NO_REPEAT, "round", "space"];

/// A key of the style object, with a value for each layer.
pub(crate) fn list(
    key: &'static str,
    value: &str,
    read: impl Fn(&str) -> Result<WireValue, String>,
) -> Translation {
    let items = top_level_arguments(js_trim(value))
        .into_iter()
        .map(read)
        .collect::<Result<Vec<WireValue>, String>>()?;
    single(key, WireValue::Array(items))
}

/// The same for a list of keywords.
pub(crate) fn keywords(key: &'static str, value: &str, allowed: &[&str]) -> Translation {
    list(key, value, |item| {
        let lower = item.to_lowercase();
        if allowed.contains(&lower.as_str()) {
            return Ok(text(&lower));
        }

        Err(format!("\"{item}\" is not {}", allowed.join(", ")))
    })
}

/// The pictures, the first on top.
pub(crate) fn images(key: &'static str, value: &str) -> Translation {
    list(key, value, image)
}

pub(crate) fn is_size_word(word: &str) -> bool {
    matches!(word, AUTO | COVER | CONTAIN) || length_percentage(word).is_some()
}

// One side of a size: `auto` is null.
fn size_side(word: &str) -> Option<WireValue> {
    let is_auto = word == AUTO;
    if is_auto {
        return Some(WireValue::Null);
    }

    measured_size(word)
}

fn sides(width: WireValue, height: WireValue) -> WireValue {
    tagged("sides", vec![("width", width), ("height", height)])
}

/// A size of one or two words, the picture's own when there are none.
pub(crate) fn size_of(words: &[String]) -> Option<WireValue> {
    match words {
        [] => Some(sides(WireValue::Null, WireValue::Null)),
        [one] if one == COVER || one == CONTAIN => Some(tagged(one, Vec::new())),
        [width] => Some(sides(size_side(width)?, WireValue::Null)),
        [width, height] => Some(sides(size_side(width)?, size_side(height)?)),
        _ => None,
    }
}

fn written_size(item: &str) -> Result<WireValue, String> {
    let words = split_value(&item.to_lowercase());
    size_of(&words)
        .filter(|_| !words.is_empty())
        .ok_or_else(|| {
            format!("\"{item}\" is not \"cover\", \"contain\" or one or two of px, % and auto")
        })
}

/// The size of each picture.
pub(crate) fn sizes(key: &'static str, value: &str) -> Translation {
    list(key, value, written_size)
}

fn written_position(item: &str) -> Result<WireValue, String> {
    position(&split_value(&item.to_lowercase()))
        .map(|place| point(&place))
        .ok_or_else(|| {
            format!("\"{item}\" is not a position: px, %, left, center, right, top and bottom, or a side and how far from it")
        })
}

/// Where each picture sits.
pub(crate) fn positions(key: &'static str, value: &str) -> Translation {
    list(key, value, written_position)
}

/// Whether a word says how a picture repeats.
pub(crate) fn is_repeat_word(word: &str) -> bool {
    REPEAT_STYLES.contains(&word) || matches!(word, REPEAT_X | REPEAT_Y)
}

/// One way for both directions, or one for each; `repeat` when there is no word.
pub(crate) fn repeat_of(words: &[String]) -> Option<String> {
    let is_style = |word: &String| REPEAT_STYLES.contains(&word.as_str());
    match words {
        [] => Some(REPEAT.to_owned()),
        [one] if is_repeat_word(one) => Some(one.clone()),
        [across, down] if is_style(across) && is_style(down) => {
            Some(match (across.as_str(), down.as_str()) {
                (REPEAT, NO_REPEAT) => REPEAT_X.to_owned(),
                (NO_REPEAT, REPEAT) => REPEAT_Y.to_owned(),
                (one, other) if one == other => one.to_owned(),
                (one, other) => format!("{one} {other}"),
            })
        }
        _ => None,
    }
}

/// How each picture tiles.
pub(crate) fn repeats(key: &'static str, value: &str) -> Translation {
    list(key, value, |item| {
        let words = split_value(&item.to_lowercase());
        repeat_of(&words)
            .filter(|_| !words.is_empty())
            .map(WireValue::Text)
            .ok_or_else(|| {
                format!(
                    "\"{item}\" is not {REPEAT_X}, {REPEAT_Y} or one or two of {}",
                    REPEAT_STYLES.join(", ")
                )
            })
    })
}

/// The words of a shorthand's layer that place its picture.
#[derive(Default)]
pub(crate) struct Placing {
    position: Vec<String>,
    size: Vec<String>,
    repeat: Vec<String>,
    is_size: bool,
}

/// How a layer's picture is placed, sized and repeated.
pub(crate) struct Placed {
    pub(crate) position: WireValue,
    pub(crate) size: WireValue,
    pub(crate) repeat: WireValue,
}

impl Placing {
    /// Takes a word (lower case) that places the picture; `false` for any other.
    pub(crate) fn take(&mut self, word: &str) -> bool {
        let is_slash = word == "/";
        if is_slash {
            self.is_size = true;
            return true;
        }

        if is_repeat_word(word) {
            self.repeat.push(word.to_owned());
            return true;
        }

        let is_size = self.is_size && self.size.len() < 2 && is_size_word(word);
        if is_size {
            self.size.push(word.to_owned());
            return true;
        }

        if crate::values::translate::position::is_position_word(word) {
            self.position.push(word.to_owned());
            return true;
        }

        self.take_joined(word)
    }

    // `center/cover`, written without spaces
    fn take_joined(&mut self, word: &str) -> bool {
        let Some((before, after)) = word.split_once('/') else {
            return false;
        };
        let is_joined = before.is_empty() || self.take(before);
        self.is_size = true;
        is_joined && (after.is_empty() || self.take(after))
    }

    /// The words as the host reads them, what is left out filled in; `None` when they do not add up.
    pub(crate) fn placed(&self) -> Option<Placed> {
        let zero = || length_percentage("0%");
        let place = if self.position.is_empty() {
            [zero()?, zero()?]
        } else {
            position(&self.position)?
        };
        let is_size_missing = self.is_size && self.size.is_empty();
        let is_size_alone = !self.size.is_empty() && self.position.is_empty();
        let is_malformed = is_size_missing || is_size_alone;
        if is_malformed {
            return None;
        }

        Some(Placed {
            position: point(&place),
            size: size_of(&self.size)?,
            repeat: WireValue::Text(repeat_of(&self.repeat)?),
        })
    }
}
