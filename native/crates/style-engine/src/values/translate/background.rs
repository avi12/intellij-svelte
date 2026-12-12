//! `background` and its longhands: gradients and pictures, their size, position and repeat.

use crate::javascript::number::{format_number, is_decimal, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::translate::gradient::gradient;
use crate::values::translate::shapes::{measure, point, tagged};
use crate::values::translate::single;
use crate::values::value::{parse_color, parse_length, split_value};
use crate::values::Translation;

const NONE: &str = "none";
const AUTO: &str = "auto";
const URL_OPEN_LENGTH: usize = "url(".len();
const REPEATS: [&str; 4] = ["repeat", "repeat-x", "repeat-y", "no-repeat"];
const PICTURE_TYPES: [&str; 6] = [
    "data:image/svg+xml;base64,",
    "data:image/png;base64,",
    "data:image/jpeg;base64,",
    "data:image/jpg;base64,",
    "data:image/gif;base64,",
    "data:image/bmp;base64,",
];

/// A length in px (written as its number) or a percentage.
pub(crate) fn length_percent(text: &str) -> Option<String> {
    if let Some(share) = text.strip_suffix('%') {
        return is_decimal(share, true).then(|| text.to_owned());
    }

    parse_length(text).map(format_number)
}

fn keyword_share(word: &str) -> Option<&'static str> {
    match word {
        "left" | "top" => Some("0%"),
        "center" => Some("50%"),
        "right" | "bottom" => Some("100%"),
        _ => None,
    }
}

/// A position of one or two words, as `[x, y]`.
pub(crate) fn position(words: &[String]) -> Option<[String; 2]> {
    let read = |word: &str| {
        keyword_share(word)
            .map(str::to_owned)
            .or_else(|| length_percent(word))
    };
    let center = || "50%".to_owned();
    let is_vertical = |word: &str| word == "top" || word == "bottom";
    let is_horizontal = |word: &str| word == "left" || word == "right";
    match words {
        [one] if is_vertical(one) => Some([center(), read(one)?]),
        [one] => Some([read(one)?, center()]),
        [first, second] if is_vertical(first) || is_horizontal(second) => {
            let is_unswappable = is_horizontal(first) || is_vertical(second);
            if is_unswappable {
                return None;
            }

            Some([read(second)?, read(first)?])
        }
        [first, second] => Some([read(first)?, read(second)?]),
        _ => None,
    }
}

// An image: a gradient, or a picture written into the stylesheet.
fn image(written: &str) -> Result<WireValue, String> {
    let trimmed = js_trim(written);
    let lower = trimmed.to_lowercase();
    let is_lower_2 = lower == NONE;
    if is_lower_2 {
        return Ok(WireValue::Null);
    }

    if lower.starts_with("url(") {
        let inner = trimmed
            .get(URL_OPEN_LENGTH..trimmed.len().saturating_sub(1))
            .map_or("", js_trim)
            .trim_matches(['"', '\'']);
        let is_picture = PICTURE_TYPES.iter().any(|prefix| inner.starts_with(prefix));
        if is_picture {
            let mut picture = JsObject::new();
            picture.insert("kind", WireValue::Text("url".to_owned()));
            picture.insert("uri", WireValue::Text(inner.to_owned()));
            return Ok(WireValue::Object(picture));
        }

        return Err(format!(
            "\"{written}\" cannot be loaded: name a file of the plugin or a base64 data: URI (png, jpeg, gif, bmp or svg)"
        ));
    }

    gradient(&lower).ok_or_else(|| {
        format!(
            "\"{written}\" is not \"none\", url(data:...) or a linear, radial or conic gradient"
        )
    })
}

fn list(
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

/// `background-image`: the layers, the first on top.
pub(crate) fn background_image(value: &str) -> Translation {
    let layers = top_level_arguments(js_trim(value))
        .into_iter()
        .map(image)
        .collect::<Result<Vec<WireValue>, String>>()?;
    single(wire::BACKGROUND_IMAGE, WireValue::Array(layers))
}

fn is_size_word(word: &str) -> bool {
    word == AUTO || word == "cover" || word == "contain" || length_percent(word).is_some()
}

// One side of a size: `auto` is null.
fn size_side(word: &str) -> Option<WireValue> {
    let is_word_auto = word == AUTO;
    if is_word_auto {
        Some(WireValue::Null)
    } else {
        measure(&length_percent(word)?)
    }
}

fn size_of(words: &[String]) -> Option<WireValue> {
    match words {
        [one] if one == "cover" || one == "contain" => Some(tagged(one, Vec::new())),
        [width] => Some(sides(size_side(width)?, WireValue::Null)),
        [width, height] => Some(sides(size_side(width)?, size_side(height)?)),
        _ => None,
    }
}

fn sides(width: WireValue, height: WireValue) -> WireValue {
    tagged("sides", vec![("width", width), ("height", height)])
}

fn written_size(item: &str) -> Result<WireValue, String> {
    size_of(&split_value(&item.to_lowercase())).ok_or_else(|| {
        format!("\"{item}\" is not \"cover\", \"contain\" or one or two of px, % and auto")
    })
}

/// `background-size`: `cover`, `contain`, or a width and a height.
pub(crate) fn background_size(value: &str) -> Translation {
    list(wire::BACKGROUND_SIZE, value, written_size)
}

fn written_position(item: &str) -> Result<WireValue, String> {
    position(&split_value(&item.to_lowercase()))
        .and_then(|place| point(&place))
        .ok_or_else(|| {
            format!("\"{item}\" is not one or two of px, %, left, center, right, top and bottom")
        })
}

/// `background-position`: where the picture sits in the box.
pub(crate) fn background_position(value: &str) -> Translation {
    list(wire::BACKGROUND_POSITION, value, written_position)
}

fn repeat_of(words: &[String]) -> Option<&'static str> {
    let written = match words {
        [one] => one.clone(),
        [x, y] if x == y => x.clone(),
        [x, y] if x == "repeat" && y == "no-repeat" => "repeat-x".to_owned(),
        [x, y] if x == "no-repeat" && y == "repeat" => "repeat-y".to_owned(),
        _ => return None,
    };
    REPEATS.into_iter().find(|name| *name == written)
}

fn written_repeat(item: &str) -> Result<WireValue, String> {
    repeat_of(&split_value(&item.to_lowercase()))
        .map(|name| WireValue::Text(name.to_owned()))
        .ok_or_else(|| format!("\"{item}\" is not {}", REPEATS.join(", ")))
}

/// `background-repeat`: how the picture tiles.
pub(crate) fn background_repeat(value: &str) -> Translation {
    list(wire::BACKGROUND_REPEAT, value, written_repeat)
}

#[derive(Default)]
struct Layer {
    image: Option<WireValue>,
    color: Option<String>,
    position: Vec<String>,
    size: Vec<String>,
    repeat: Vec<String>,
}

// One layer of the shorthand: its words in any order, the size after `<position> /`.
fn layer(item: &str) -> Result<Layer, String> {
    let mut found = Layer::default();
    let mut is_size = false;
    for word in split_value(item) {
        let lower = word.to_lowercase();
        let is_image = lower == NONE || lower.contains("gradient(") || lower.starts_with("url(");
        let is_lower = lower == "/";
        let is_size_value = is_size && is_size_word(&lower);
        let is_position = keyword_share(&lower).is_some() || length_percent(&lower).is_some();
        if is_lower {
            is_size = true;
        } else if is_image {
            found.image = Some(image(&word)?);
        } else if REPEATS.contains(&lower.as_str()) {
            found.repeat.push(lower);
        } else if is_size_value {
            found.size.push(lower);
        } else if is_position {
            found.position.push(lower);
        } else if let Some(color) = parse_color(&lower) {
            found.color = Some(color);
        } else if let Some((before, after)) = lower.split_once('/') {
            found.position.push(before.to_owned());
            found.size.push(after.to_owned());
            is_size = true;
        } else {
            return Err(format!("\"{word}\" is not a part of a background"));
        }
    }

    Ok(found)
}

#[derive(Default)]
struct Lists {
    images: Vec<WireValue>,
    positions: Vec<WireValue>,
    sizes: Vec<WireValue>,
    repeats: Vec<WireValue>,
}

impl Lists {
    // Adds a layer that has a picture, filling in what it leaves out.
    fn push(&mut self, found: &Layer) -> Option<()> {
        let Some(image) = &found.image else {
            return Some(());
        };
        self.images.push(image.clone());
        let place = if found.position.is_empty() {
            ["0%".to_owned(), "0%".to_owned()]
        } else {
            position(&found.position)?
        };
        self.positions.push(point(&place)?);
        self.sizes.push(if found.size.is_empty() {
            sides(WireValue::Null, WireValue::Null)
        } else {
            size_of(&found.size)?
        });
        let repeat = if found.repeat.is_empty() {
            "repeat"
        } else {
            repeat_of(&found.repeat)?
        };
        self.repeats.push(WireValue::Text(repeat.to_owned()));
        Some(())
    }
}

/// `background`: the color, and the layers with their position, size and repeat.
pub(crate) fn background(value: &str) -> Translation {
    let mut lists = Lists::default();
    let mut color = None;
    for item in top_level_arguments(js_trim(value)) {
        let found = layer(item)?;
        lists
            .push(&found)
            .ok_or_else(|| format!("\"{value}\" is not a background"))?;
        color = found.color.or(color);
    }

    let mut object = JsObject::new();
    object.insert(
        wire::BACKGROUND_COLOR,
        color.map_or(WireValue::Null, WireValue::Text),
    );
    object.insert(wire::BACKGROUND_IMAGE, WireValue::Array(lists.images));
    object.insert(wire::BACKGROUND_POSITION, WireValue::Array(lists.positions));
    object.insert(wire::BACKGROUND_SIZE, WireValue::Array(lists.sizes));
    object.insert(wire::BACKGROUND_REPEAT, WireValue::Array(lists.repeats));
    Ok(object)
}
