//! How a component that shows a picture fits it into its box, and how an SVG is painted.

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::read::{length_percentage, number, number_or_percentage};
use crate::values::translate::boxes::background::box_color;
use crate::values::translate::position::position;
use crate::values::translate::shapes::basic::basic_shape;
use crate::values::translate::shapes::{point, text};
use crate::values::translate::{keyword, single};
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";
const NORMAL: &str = "normal";
const FITS: &[&str] = &["fill", "contain", "cover", NONE, "scale-down"];
const RENDERINGS: &[&str] = &["auto", "smooth", "crisp-edges", "pixelated"];
const ORIENTATIONS: &[&str] = &["from-image", NONE];
const FILL_RULES: &[&str] = &["nonzero", "evenodd"];
const LINE_CAPS: &[&str] = &["butt", "round", "square"];
const LINE_JOINS: &[&str] = &["miter", "round", "bevel"];
const PAINTS: [&str; 3] = ["fill", "stroke", "markers"];

/// `object-fit`: how the picture fills the box of its component.
pub(crate) fn object_fit(value: &str) -> Translation {
    keyword(FITS, wire::OBJECT_FIT, value, false)
}

/// `object-position`: where in the box it sits.
pub(crate) fn object_position(value: &str) -> Translation {
    position(&split_value(&js_trim(value).to_lowercase())).map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not a position: px, %, left, center, right, top and bottom"
            ))
        },
        |place| single(wire::OBJECT_POSITION, point(&place)),
    )
}

/// `object-view-box`: the part of the picture that is shown.
pub(crate) fn object_view_box(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_whole = lower == NONE;
    if is_whole {
        return single(wire::OBJECT_VIEW_BOX, WireValue::Null);
    }

    let is_rectangle = ["inset(", "xywh(", "rect("]
        .iter()
        .any(|name| lower.starts_with(name));
    basic_shape(&lower).filter(|_| is_rectangle).map_or_else(
        || {
            Err(format!(
                "\"{value}\" is not \"none\", inset(), xywh() or rect()"
            ))
        },
        |shape| single(wire::OBJECT_VIEW_BOX, shape),
    )
}

/// `image-rendering`: whether an enlarged picture is smoothed or shows its pixels.
pub(crate) fn image_rendering(value: &str) -> Translation {
    keyword(RENDERINGS, wire::IMAGE_RENDERING, value, false)
}

/// `image-orientation`: whether a photo is turned as the camera noted.
pub(crate) fn image_orientation(value: &str) -> Translation {
    keyword(ORIENTATIONS, wire::IMAGE_ORIENTATION, value, false)
}

// A color, or none: what an SVG's shapes are filled or outlined with.
fn paint(key: &'static str, value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(NONE) {
        return single(key, text(NONE));
    }

    box_color(value).map_or_else(
        || Err(format!("\"{value}\" is not \"none\" or a color")),
        |color| single(key, WireValue::Text(color)),
    )
}

fn share(key: &'static str, value: &str) -> Translation {
    number_or_percentage(value).map_or_else(
        || Err(format!("\"{value}\" is not a number or a percentage")),
        |share| single(key, WireValue::Number(share.clamp(0.0, 1.0))),
    )
}

// A length of an SVG, which is a number of its own units, px or a share of the picture.
fn svg_length(word: &str) -> Option<String> {
    if let Some(amount) = number(word) {
        return Some(amount.to_string());
    }

    let length = length_percentage(word)?;
    length
        .pixels()
        .map(|pixels| pixels.to_string())
        .or_else(|| length.percentage().map(|share| format!("{share}%")))
}

fn one_length(key: &'static str, value: &str, is_signed: bool) -> Translation {
    svg_length(js_trim(value))
        .filter(|length| is_signed || !length.starts_with('-'))
        .map_or_else(
            || Err(format!("\"{value}\" is not a number, px or %")),
            |length| single(key, WireValue::Text(length)),
        )
}

/// `fill`: the color inside an SVG's shapes.
pub(crate) fn fill(value: &str) -> Translation {
    paint(wire::FILL, value)
}

/// `fill-opacity`.
pub(crate) fn fill_opacity(value: &str) -> Translation {
    share(wire::FILL_OPACITY, value)
}

/// `fill-rule`: what of a shape that crosses itself is inside.
pub(crate) fn fill_rule(value: &str) -> Translation {
    keyword(FILL_RULES, wire::FILL_RULE, value, false)
}

/// `stroke` and `stroke-color`: the color of an SVG's lines.
pub(crate) fn stroke(value: &str) -> Translation {
    paint(wire::STROKE, value)
}

/// `stroke-opacity`.
pub(crate) fn stroke_opacity(value: &str) -> Translation {
    share(wire::STROKE_OPACITY, value)
}

/// `stroke-width`.
pub(crate) fn stroke_width(value: &str) -> Translation {
    one_length(wire::STROKE_WIDTH, value, false)
}

/// `stroke-linecap`: how a line ends.
pub(crate) fn stroke_linecap(value: &str) -> Translation {
    keyword(LINE_CAPS, wire::STROKE_LINECAP, value, false)
}

/// `stroke-linejoin`: how two lines meet.
pub(crate) fn stroke_linejoin(value: &str) -> Translation {
    keyword(LINE_JOINS, wire::STROKE_LINEJOIN, value, false)
}

/// `stroke-miterlimit`: how long the point of a sharp corner may be.
pub(crate) fn stroke_miterlimit(value: &str) -> Translation {
    number(value).filter(|limit| *limit >= 1.0).map_or_else(
        || Err(format!("\"{value}\" is not a number of 1 or more")),
        |limit| single(wire::STROKE_MITERLIMIT, WireValue::Number(limit)),
    )
}

/// `stroke-dasharray`: the lengths of the dashes and the gaps between them.
pub(crate) fn stroke_dasharray(value: &str) -> Translation {
    let trimmed = js_trim(value);
    if trimmed.eq_ignore_ascii_case(NONE) {
        return single(wire::STROKE_DASHARRAY, text(NONE));
    }

    split_value(&trimmed.replace(',', " "))
        .iter()
        .map(|word| svg_length(word).filter(|length| !length.starts_with('-')))
        .collect::<Option<Vec<_>>>()
        .filter(|lengths| !lengths.is_empty())
        .map_or_else(
            || {
                Err(format!(
                    "\"{value}\" is not \"none\" or lengths of dashes and gaps"
                ))
            },
            |lengths| single(wire::STROKE_DASHARRAY, WireValue::Text(lengths.join(","))),
        )
}

/// `stroke-dashoffset`: where in the dashes a line begins.
pub(crate) fn stroke_dashoffset(value: &str) -> Translation {
    one_length(wire::STROKE_DASHOFFSET, value, true)
}

/// `paint-order`: which of the fill and the line is painted first.
pub(crate) fn paint_order(value: &str) -> Translation {
    let words = split_value(&js_trim(value).to_lowercase());
    let is_normal = matches!(words.as_slice(), [only] if only == NORMAL);
    let is_known = words.iter().all(|word| PAINTS.contains(&word.as_str()));
    let is_repeated = PAINTS
        .iter()
        .any(|name| words.iter().filter(|word| word == name).count() > 1);
    let is_order = is_known && !is_repeated && !words.is_empty();
    let is_read = is_normal || is_order;
    if is_read {
        return single(wire::PAINT_ORDER, WireValue::Text(words.join(" ")));
    }

    Err(format!(
        "\"{value}\" is not \"normal\" or some of fill, stroke and markers"
    ))
}
