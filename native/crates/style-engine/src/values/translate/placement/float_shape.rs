//! `shape-outside` and what goes with it: the outline of a float that lines beside it follow.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::{length_percentage, number_or_percentage};
use crate::values::translate::images::{image, is_image_word};
use crate::values::translate::shapes::basic::shape_in_box;
use crate::values::translate::single;
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";
const SHAPE_BOXES: [&str; 4] = ["margin-box", "border-box", "padding-box", "content-box"];

/// `shape-outside`: a shape, a box of the float, or what a picture covers.
pub(crate) fn shape_outside(value: &str) -> Translation {
    let text = js_trim(value);
    if text.eq_ignore_ascii_case(NONE) {
        return single(wire::SHAPE_OUTSIDE, WireValue::Null);
    }

    if let Some(shape) = shape_in_box(&split_value(text), &SHAPE_BOXES) {
        return single(wire::SHAPE_OUTSIDE, shape);
    }

    if !is_image_word(text) {
        return Err(format!(
            "\"{value}\" is not \"none\", a box ({}), a shape such as circle(), url() or a gradient",
            SHAPE_BOXES.join(", ")
        ));
    }

    let picture = image(text)?;
    let mut object = JsObject::new();
    object.insert("image", picture);
    single(wire::SHAPE_OUTSIDE, WireValue::Object(object))
}

/// `shape-margin`: how far lines stay from the outline.
pub(crate) fn shape_margin(value: &str) -> Translation {
    let length = length_percentage(js_trim(value))
        .filter(|length| !length.is_negative())
        .ok_or_else(|| format!("\"{value}\" is not a length or a percentage of 0 or more"))?;
    single(wire::SHAPE_MARGIN, length.to_wire())
}

/// `shape-image-threshold`: how opaque a picture has to be to count, from 0 to 1.
pub(crate) fn shape_image_threshold(value: &str) -> Translation {
    let share = number_or_percentage(js_trim(value))
        .ok_or_else(|| format!("\"{value}\" is not a number or a percentage"))?;
    single(
        wire::SHAPE_IMAGE_THRESHOLD,
        WireValue::Number(share.clamp(0.0, 1.0)),
    )
}
