//! `border-image` and `mask-border`: a picture cut in nine, its corners kept and its edges
//! stretched or repeated around the box.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::{length, number, percentage};
use crate::values::translate::boxes::borders::four;
use crate::values::translate::images::{image, is_image_word};
use crate::values::translate::shapes::{measured_size, object, text};
use crate::values::translate::{keyword, single, AUTO};
use crate::values::value::split_value;
use crate::values::Translation;

const FILL: &str = "fill";
const REPEATS: [&str; 4] = ["stretch", "repeat", "round", "space"];
const MODES: [&str; 2] = ["alpha", "luminance"];
const SIDE_NAMES: [&str; 4] = ["top", "right", "bottom", "left"];

/// The style keys of one of the two properties.
struct Keys {
    source: &'static str,
    slice: &'static str,
    width: &'static str,
    outset: &'static str,
    repeat: &'static str,
    mode: Option<&'static str>,
}

const BORDER: Keys = Keys {
    source: wire::BORDER_IMAGE_SOURCE,
    slice: wire::BORDER_IMAGE_SLICE,
    width: wire::BORDER_IMAGE_WIDTH,
    outset: wire::BORDER_IMAGE_OUTSET,
    repeat: wire::BORDER_IMAGE_REPEAT,
    mode: None,
};
const MASK: Keys = Keys {
    source: wire::MASK_BORDER_SOURCE,
    slice: wire::MASK_BORDER_SLICE,
    width: wire::MASK_BORDER_WIDTH,
    outset: wire::MASK_BORDER_OUTSET,
    repeat: wire::MASK_BORDER_REPEAT,
    mode: Some(wire::MASK_BORDER_MODE),
};
/// All a border image is said with, which `border` takes away.
pub(crate) const BORDER_IMAGE: [&str; 5] = [
    BORDER.source,
    BORDER.slice,
    BORDER.width,
    BORDER.outset,
    BORDER.repeat,
];

fn by_side(sides: [WireValue; 4]) -> Vec<(&'static str, WireValue)> {
    SIDE_NAMES.into_iter().zip(sides).collect()
}

// A number of times the border's width.
fn times(word: &str) -> Option<WireValue> {
    number(word)
        .filter(|amount| *amount >= 0.0)
        .map(|amount| object(vec![("times", WireValue::Number(amount))]))
}

fn sides(words: &[String], read: fn(&str) -> Option<WireValue>) -> Option<WireValue> {
    let found = words
        .iter()
        .map(|word| read(word))
        .collect::<Option<Vec<_>>>()?;
    four(&found).map(|all| object(by_side(all)))
}

// How far into the picture a cut is: a number of its pixels, or a share of it.
fn cut(word: &str) -> Option<WireValue> {
    if percentage(word).is_some() {
        return measured_size(word);
    }

    number(word).and_then(|pixels| measured_size(&format!("{pixels}px")))
}

fn slice_of(words: &[String]) -> Option<WireValue> {
    let is_filled = words.iter().any(|word| word == FILL);
    let found = words
        .iter()
        .filter(|word| *word != FILL)
        .map(|word| cut(word))
        .collect::<Option<Vec<_>>>()?;
    let mut entries = by_side(four(&found)?);
    entries.push(("isFilled", WireValue::Bool(is_filled)));
    Some(object(entries))
}

fn width_side(word: &str) -> Option<WireValue> {
    let is_auto = word == AUTO;
    if is_auto {
        return Some(WireValue::Null);
    }

    times(word).or_else(|| measured_size(word))
}

fn width_of(words: &[String]) -> Option<WireValue> {
    sides(words, width_side)
}

fn outset_of(words: &[String]) -> Option<WireValue> {
    sides(words, |word| {
        times(word).or_else(|| {
            length(word)?;
            measured_size(word)
        })
    })
}

fn repeat_of(words: &[String]) -> Option<WireValue> {
    let is_known = |word: &String| REPEATS.contains(&word.as_str());
    let (across, down) = match words {
        [both] if is_known(both) => (both, both),
        [across, down] if is_known(across) && is_known(down) => (across, down),
        _ => return None,
    };
    Some(WireValue::Array(vec![text(across), text(down)]))
}

/// Reads the words of one longhand, and says what they should have been.
struct Reader {
    read: fn(&[String]) -> Option<WireValue>,
    expected: &'static str,
}

const SLICES: Reader = Reader {
    read: slice_of,
    expected: "one to four numbers or percentages, and fill",
};
const WIDTHS: Reader = Reader {
    read: width_of,
    expected: "one to four of a number, px, % and auto",
};
const OUTSETS: Reader = Reader {
    read: outset_of,
    expected: "one to four numbers or lengths in px",
};
const WAYS: Reader = Reader {
    read: repeat_of,
    expected: "one or two of stretch, repeat, round and space",
};

impl Reader {
    fn words(&self, words: &[String]) -> Result<WireValue, String> {
        (self.read)(words)
            .ok_or_else(|| format!("\"{}\" is not {}", words.join(" "), self.expected))
    }

    fn longhand(&self, key: &'static str, value: &str) -> Translation {
        single(key, self.words(&split_value(&value.to_lowercase()))?)
    }

    // A part a shorthand leaves out is taken back.
    fn part(&self, words: &[String]) -> Result<WireValue, String> {
        if words.is_empty() {
            Ok(WireValue::Null)
        } else {
            self.words(words)
        }
    }
}

macro_rules! longhands {
    ($($name:ident = $keys:ident.$key:ident, $reader:ident;)+) => {
        $(
            #[doc = concat!("`", stringify!($name), "`, with dashes.")]
            pub(crate) fn $name(value: &str) -> Translation {
                $reader.longhand($keys.$key, value)
            }
        )+
    };
}

longhands! {
    border_image_slice = BORDER.slice, SLICES;
    border_image_width = BORDER.width, WIDTHS;
    border_image_outset = BORDER.outset, OUTSETS;
    border_image_repeat = BORDER.repeat, WAYS;
    mask_border_slice = MASK.slice, SLICES;
    mask_border_width = MASK.width, WIDTHS;
    mask_border_outset = MASK.outset, OUTSETS;
    mask_border_repeat = MASK.repeat, WAYS;
}

/// `border-image-source`.
pub(crate) fn border_image_source(value: &str) -> Translation {
    single(BORDER.source, image(value)?)
}

/// `mask-border-source`.
pub(crate) fn mask_border_source(value: &str) -> Translation {
    single(MASK.source, image(value)?)
}

/// `mask-border-mode`: whether the picture's opacity or its lightness counts.
pub(crate) fn mask_border_mode(value: &str) -> Translation {
    keyword(&MODES, wire::MASK_BORDER_MODE, value, false)
}

// The words of a shorthand by what they say; the three lists of lengths stand around slashes.
#[derive(Default)]
struct Words {
    source: Option<WireValue>,
    lists: [Vec<String>; 3],
    i_list: usize,
    repeat: Vec<String>,
    mode: Option<String>,
}

impl Words {
    fn read(value: &str, has_mode: bool) -> Result<Self, String> {
        let mut found = Self::default();
        for word in split_value(value) {
            let lower = word.to_lowercase();
            let is_mode = has_mode && MODES.contains(&lower.as_str());
            if is_image_word(&word) {
                found.source = Some(image(&word)?);
            } else if REPEATS.contains(&lower.as_str()) {
                found.repeat.push(lower);
            } else if is_mode {
                found.mode = Some(lower);
            } else {
                found
                    .push(&lower)
                    .ok_or_else(|| format!("\"{word}\" is not a part of a border picture"))?;
            }
        }

        Ok(found)
    }

    // `30/2` and `/` move on to the next list.
    fn push(&mut self, word: &str) -> Option<()> {
        for (i_part, part) in word.split('/').enumerate() {
            self.i_list += i_part.min(1);

            if !part.is_empty() {
                self.lists.get_mut(self.i_list)?.push(part.to_owned());
            }
        }

        Some(())
    }
}

fn shorthand(keys: &Keys, value: &str) -> Translation {
    let found = Words::read(js_trim(value), keys.mode.is_some())?;
    let [slice, width, outset] = &found.lists;
    let mut object = JsObject::new();
    object.insert(keys.source, found.source.unwrap_or(WireValue::Null));
    object.insert(keys.slice, SLICES.part(slice)?);
    object.insert(keys.width, WIDTHS.part(width)?);
    object.insert(keys.outset, OUTSETS.part(outset)?);
    object.insert(keys.repeat, WAYS.part(&found.repeat)?);
    if let Some(mode) = keys.mode {
        object.insert(mode, found.mode.map_or(WireValue::Null, WireValue::Text));
    }

    Ok(object)
}

/// `border-image`: the picture, where it is cut, how wide its edges are and how they repeat.
pub(crate) fn border_image(value: &str) -> Translation {
    shorthand(&BORDER, value)
}

/// `mask-border`: the same for a picture that masks the element.
pub(crate) fn mask_border(value: &str) -> Translation {
    shorthand(&MASK, value)
}
