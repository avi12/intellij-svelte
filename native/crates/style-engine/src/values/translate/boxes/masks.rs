//! `mask` and its longhands: pictures whose opacity or lightness says how much of the element shows.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::translate::boxes::layers;
use crate::values::translate::boxes::layers::Placing;
use crate::values::translate::images::{image, is_image_word};
use crate::values::translate::shapes::text;
use crate::values::value::split_value;
use crate::values::Translation;

const BORDER_BOX: &str = "border-box";
const NO_CLIP: &str = "no-clip";
const ADD: &str = "add";
const MATCH_SOURCE: &str = "match-source";
const BOXES: &[&str] = &[
    BORDER_BOX,
    "padding-box",
    "content-box",
    "fill-box",
    "stroke-box",
    "view-box",
];
/// The names `WebKit` first had for three of the boxes.
const OLD_BOXES: [&str; 3] = ["border", "padding", "content"];
const COMPOSITES: &[&str] = &[ADD, "subtract", "intersect", "exclude"];
const MODES: &[&str] = &[MATCH_SOURCE, "alpha", "luminance"];

// A box by the name CSS gives it now.
fn box_named(word: &str) -> Option<String> {
    let name = if OLD_BOXES.contains(&word) {
        format!("{word}-box")
    } else {
        word.to_owned()
    };
    BOXES.contains(&name.as_str()).then_some(name)
}

/// `mask-image`: the layers, the first on top.
pub(crate) fn mask_image(value: &str) -> Translation {
    layers::images(wire::MASK_IMAGE, value)
}

/// `mask-size`.
pub(crate) fn mask_size(value: &str) -> Translation {
    layers::sizes(wire::MASK_SIZE, value)
}

/// `mask-position`.
pub(crate) fn mask_position(value: &str) -> Translation {
    layers::positions(wire::MASK_POSITION, value)
}

/// `mask-repeat`.
pub(crate) fn mask_repeat(value: &str) -> Translation {
    layers::repeats(wire::MASK_REPEAT, value)
}

/// `mask-composite`: how a layer is put together with those below it.
pub(crate) fn mask_composite(value: &str) -> Translation {
    layers::keywords(wire::MASK_COMPOSITE, value, COMPOSITES)
}

/// `mask-mode`: whether the picture's opacity or its lightness counts.
pub(crate) fn mask_mode(value: &str) -> Translation {
    layers::keywords(wire::MASK_MODE, value, MODES)
}

fn boxes(key: &'static str, value: &str, is_clip: bool) -> Translation {
    layers::list(key, value, |item| {
        let lower = item.to_lowercase();
        let is_unclipped = is_clip && lower == NO_CLIP;
        if is_unclipped {
            return Ok(text(NO_CLIP));
        }

        box_named(&lower)
            .map(WireValue::Text)
            .ok_or_else(|| format!("\"{item}\" is not {}", BOXES.join(", ")))
    })
}

/// `mask-origin`: what each layer is placed in.
pub(crate) fn mask_origin(value: &str) -> Translation {
    boxes(wire::MASK_ORIGIN, value, false)
}

/// `mask-clip`: how far each layer reaches.
pub(crate) fn mask_clip(value: &str) -> Translation {
    boxes(wire::MASK_CLIP, value, true)
}

#[derive(Default)]
struct Layer {
    image: Option<WireValue>,
    placing: Placing,
    boxes: Vec<String>,
    is_unclipped: bool,
    composite: Option<String>,
    mode: Option<String>,
}

fn layer(item: &str) -> Result<Layer, String> {
    let mut found = Layer::default();
    for word in split_value(item) {
        let lower = word.to_lowercase();
        let is_unclipped = lower == NO_CLIP;
        if is_image_word(&word) {
            found.image = Some(image(&word)?);
        } else if is_unclipped {
            found.is_unclipped = true;
        } else if COMPOSITES.contains(&lower.as_str()) {
            found.composite = Some(lower);
        } else if MODES.contains(&lower.as_str()) {
            found.mode = Some(lower);
        } else if let Some(name) = box_named(&lower) {
            found.boxes.push(name);
        } else if !found.placing.take(&lower) {
            return Err(format!("\"{word}\" is not a part of a mask"));
        }
    }

    Ok(found)
}

impl Layer {
    fn boxes(&self) -> Option<[String; 2]> {
        let border = || BORDER_BOX.to_owned();
        let [origin, clip] = match self.boxes.as_slice() {
            [] => [border(), border()],
            [one] => [one.clone(), one.clone()],
            [origin, clip] if !self.is_unclipped => [origin.clone(), clip.clone()],
            _ => return None,
        };
        if self.is_unclipped {
            return Some([origin, NO_CLIP.to_owned()]);
        }

        Some([origin, clip])
    }
}

/// `mask`: the layers with all that places them, which takes a mask border away too.
pub(crate) fn mask(value: &str) -> Translation {
    let unreadable = || format!("\"{value}\" is not a mask");
    let mut object = JsObject::new();
    for key in [
        wire::MASK_BORDER_SOURCE,
        wire::MASK_BORDER_SLICE,
        wire::MASK_BORDER_WIDTH,
        wire::MASK_BORDER_OUTSET,
        wire::MASK_BORDER_REPEAT,
        wire::MASK_BORDER_MODE,
    ] {
        object.insert(key, WireValue::Null);
    }

    let (mut images, mut positions, mut sizes) = (Vec::new(), Vec::new(), Vec::new());
    let (mut repeats, mut origins, mut clips) = (Vec::new(), Vec::new(), Vec::new());
    let (mut composites, mut modes) = (Vec::new(), Vec::new());
    for item in top_level_arguments(js_trim(value)) {
        let found = layer(item)?;
        let placed = found.placing.placed().ok_or_else(unreadable)?;
        let [origin, clip] = found.boxes().ok_or_else(unreadable)?;
        images.push(found.image.unwrap_or(WireValue::Null));
        positions.push(placed.position);
        sizes.push(placed.size);
        repeats.push(placed.repeat);
        origins.push(WireValue::Text(origin));
        clips.push(WireValue::Text(clip));
        composites.push(text(found.composite.as_deref().unwrap_or(ADD)));
        modes.push(text(found.mode.as_deref().unwrap_or(MATCH_SOURCE)));
    }

    for (key, items) in [
        (wire::MASK_IMAGE, images),
        (wire::MASK_POSITION, positions),
        (wire::MASK_SIZE, sizes),
        (wire::MASK_REPEAT, repeats),
        (wire::MASK_ORIGIN, origins),
        (wire::MASK_CLIP, clips),
        (wire::MASK_COMPOSITE, composites),
        (wire::MASK_MODE, modes),
    ] {
        object.insert(key, WireValue::Array(items));
    }

    Ok(object)
}
