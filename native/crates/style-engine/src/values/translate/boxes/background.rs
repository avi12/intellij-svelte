//! `background` and its longhands: the color, and gradients and pictures in layers.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::translate::boxes::compositing::BLEND_MODES;
use crate::values::translate::boxes::layers;
use crate::values::translate::boxes::layers::Placing;
use crate::values::translate::images::{image, is_image_word};
use crate::values::translate::position::{along, Axis};
use crate::values::translate::shapes::{measure, text};
use crate::values::translate::single;
use crate::values::value::{parse_color, split_value};
use crate::values::Translation;

const BORDER_BOX: &str = "border-box";
const PADDING_BOX: &str = "padding-box";
const SCROLL: &str = "scroll";
/// The color of the text, which only the host knows.
pub(crate) const CURRENT_COLOR: &str = "currentcolor";
const ORIGINS: &[&str] = &[BORDER_BOX, PADDING_BOX, "content-box"];
const CLIPS: &[&str] = &[
    BORDER_BOX,
    PADDING_BOX,
    "content-box",
    "text",
    "border-area",
];
const ATTACHMENTS: &[&str] = &[SCROLL, "fixed", "local"];

/// A color of a box, or `currentcolor`, which the host reads as the color of the text.
pub(crate) fn box_color(value: &str) -> Option<String> {
    let lower = js_trim(value).to_lowercase();
    let is_text_color = lower == CURRENT_COLOR;
    if is_text_color {
        return Some(lower);
    }

    parse_color(&lower)
}

/// `background-color`.
pub(crate) fn background_color(value: &str) -> Translation {
    box_color(value).map_or_else(
        || crate::values::translate::color(wire::BACKGROUND_COLOR, value),
        |color| single(wire::BACKGROUND_COLOR, WireValue::Text(color)),
    )
}

/// `background-image`: the layers, the first on top.
pub(crate) fn background_image(value: &str) -> Translation {
    layers::images(wire::BACKGROUND_IMAGE, value)
}

/// `background-size`: `cover`, `contain`, or a width and a height.
pub(crate) fn background_size(value: &str) -> Translation {
    layers::sizes(wire::BACKGROUND_SIZE, value)
}

/// `background-position`: where the picture sits in the box.
pub(crate) fn background_position(value: &str) -> Translation {
    let mut written = layers::positions(wire::BACKGROUND_POSITION, value)?;
    written.insert(wire::BACKGROUND_POSITION_X, WireValue::Null);
    written.insert(wire::BACKGROUND_POSITION_Y, WireValue::Null);
    Ok(written)
}

fn one_axis(key: &'static str, axis: Axis, value: &str) -> Translation {
    layers::list(key, value, |item| {
        let words = split_value(&item.to_lowercase());
        along(axis, &words)
            .filter(|_| !words.is_empty())
            .map(|length| measure(&length))
            .ok_or_else(|| format!("\"{item}\" is not px, %, or a side and how far from it"))
    })
}

/// `background-position-x`.
pub(crate) fn background_position_x(value: &str) -> Translation {
    one_axis(wire::BACKGROUND_POSITION_X, Axis::Across, value)
}

/// `background-position-y`.
pub(crate) fn background_position_y(value: &str) -> Translation {
    one_axis(wire::BACKGROUND_POSITION_Y, Axis::Down, value)
}

/// `background-repeat`: how the picture tiles.
pub(crate) fn background_repeat(value: &str) -> Translation {
    layers::repeats(wire::BACKGROUND_REPEAT, value)
}

/// `background-clip`: how far each layer reaches.
pub(crate) fn background_clip(value: &str) -> Translation {
    layers::keywords(wire::BACKGROUND_CLIP, value, CLIPS)
}

/// `background-origin`: what each layer is placed in.
pub(crate) fn background_origin(value: &str) -> Translation {
    layers::keywords(wire::BACKGROUND_ORIGIN, value, ORIGINS)
}

/// `background-attachment`: whether each layer stays when its element scrolls.
pub(crate) fn background_attachment(value: &str) -> Translation {
    layers::keywords(wire::BACKGROUND_ATTACHMENT, value, ATTACHMENTS)
}

/// `background-blend-mode`: how each layer mixes with those below it.
pub(crate) fn background_blend_mode(value: &str) -> Translation {
    layers::keywords(wire::BACKGROUND_BLEND_MODE, value, BLEND_MODES)
}

#[derive(Default)]
struct Layer {
    image: Option<WireValue>,
    color: Option<String>,
    placing: Placing,
    attachment: Option<String>,
    boxes: Vec<String>,
}

// One layer of the shorthand: its words in any order, the size after `<position> /`.
fn layer(item: &str) -> Result<Layer, String> {
    let mut found = Layer::default();
    for word in split_value(item) {
        let lower = word.to_lowercase();
        if is_image_word(&word) {
            found.image = Some(image(&word)?);
        } else if ATTACHMENTS.contains(&lower.as_str()) {
            found.attachment = Some(lower);
        } else if CLIPS.contains(&lower.as_str()) {
            found.boxes.push(lower);
        } else if let Some(color) = box_color(&lower) {
            found.color = Some(color);
        } else if !found.placing.take(&lower) {
            return Err(format!("\"{word}\" is not a part of a background"));
        }
    }

    Ok(found)
}

impl Layer {
    // The box the picture is placed in, and the one it is clipped to: one word says both.
    fn boxes(&self) -> Option<[&str; 2]> {
        let words: Vec<&str> = self.boxes.iter().map(String::as_str).collect();
        match words.as_slice() {
            [] => Some([PADDING_BOX, BORDER_BOX]),
            [one] if ORIGINS.contains(one) => Some([one, one]),
            [clip] => Some([PADDING_BOX, clip]),
            [origin, clip] if ORIGINS.contains(origin) => Some([origin, clip]),
            [clip, origin] if ORIGINS.contains(origin) => Some([origin, clip]),
            _ => None,
        }
    }
}

// A key whose entries all say what no key says, which is then taken out.
fn unless_default(items: &[String], default: &str) -> WireValue {
    let is_default = items.iter().all(|item| item == default);
    if is_default {
        return WireValue::Null;
    }

    WireValue::Array(items.iter().map(|item| text(item)).collect())
}

/// `background`: the color, and the layers with all that places them.
pub(crate) fn background(value: &str) -> Translation {
    let unreadable = || format!("\"{value}\" is not a background");
    let items = top_level_arguments(js_trim(value));
    let mut color = None;
    let (mut images, mut positions, mut sizes) = (Vec::new(), Vec::new(), Vec::new());
    let (mut repeats, mut attachments) = (Vec::new(), Vec::new());
    let (mut origins, mut clips) = (Vec::new(), Vec::new());
    let last = items.len().saturating_sub(1);
    for (i_item, item) in items.into_iter().enumerate() {
        let found = layer(item)?;
        let placed = found.placing.placed().ok_or_else(unreadable)?;
        let [origin, clip] = found.boxes().ok_or_else(unreadable)?;
        let is_last = i_item == last;
        // The last layer's box clips the color too, so one without a picture counts where boxes are named
        let is_boxed = !found.boxes.is_empty() || !clips.iter().all(|clip| clip == BORDER_BOX);
        let is_counted = found.image.is_some() || (is_last && is_boxed);
        color = found.color.clone().or(color);
        if !is_counted {
            continue;
        }

        images.push(found.image.clone().unwrap_or(WireValue::Null));
        positions.push(placed.position);
        sizes.push(placed.size);
        repeats.push(placed.repeat);
        attachments.push(
            found
                .attachment
                .clone()
                .unwrap_or_else(|| SCROLL.to_owned()),
        );
        origins.push(origin.to_owned());
        clips.push(clip.to_owned());
    }

    let mut object = JsObject::new();
    object.insert(
        wire::BACKGROUND_COLOR,
        color.map_or(WireValue::Null, WireValue::Text),
    );
    object.insert(wire::BACKGROUND_IMAGE, WireValue::Array(images));
    object.insert(wire::BACKGROUND_POSITION, WireValue::Array(positions));
    object.insert(wire::BACKGROUND_POSITION_X, WireValue::Null);
    object.insert(wire::BACKGROUND_POSITION_Y, WireValue::Null);
    object.insert(wire::BACKGROUND_SIZE, WireValue::Array(sizes));
    object.insert(wire::BACKGROUND_REPEAT, WireValue::Array(repeats));
    object.insert(
        wire::BACKGROUND_ATTACHMENT,
        unless_default(&attachments, SCROLL),
    );
    object.insert(
        wire::BACKGROUND_ORIGIN,
        unless_default(&origins, PADDING_BOX),
    );
    object.insert(wire::BACKGROUND_CLIP, unless_default(&clips, BORDER_BOX));
    Ok(object)
}
