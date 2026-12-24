//! What a panel does at its edges and between its cells, and the order its children are read in.

use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::{integer, length};
use crate::values::translate::{keyword, single};
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";
const CONTENT_BOX: &str = "content-box";
const BORDER_BOX: &str = "border-box";
const TRIMMED: [&str; 4] = ["block-start", "block-end", "inline-start", "inline-end"];
const BLOCK_SIDES: &str = "block-start block-end";
const INLINE_SIDES: &str = "inline-start inline-end";

const READING_FLOWS: &[&str] = &[
    "normal",
    "source-order",
    "flex-visual",
    "flex-flow",
    "grid-rows",
    "grid-columns",
    "grid-order",
];

const COLLAPSES: &[&str] = &["separate", "collapse"];
const EMPTY_CELLS: &[&str] = &["show", "hide"];
const TABLE_LAYOUTS: &[&str] = &["auto", "fixed"];
/// The sides a caption may take, and what the ones named by the writing direction are.
const CAPTION_SIDES: [(&str, &str); 4] = [
    ("top", "top"),
    ("bottom", "bottom"),
    ("block-start", "top"),
    ("block-end", "bottom"),
];
const AXES: usize = 2;

/// `box-sizing`: every size is of the whole box unless the style says otherwise.
pub(crate) fn box_sizing(value: &str) -> Translation {
    let sent = match value.trim().to_lowercase().as_str() {
        BORDER_BOX => WireValue::Null,
        CONTENT_BOX => WireValue::Text(CONTENT_BOX.to_owned()),
        _ => {
            return Err(format!(
                "\"{value}\" is not supported (supported: {BORDER_BOX}, {CONTENT_BOX})"
            ))
        }
    };
    single(wire::BOX_SIZING, sent)
}

/// `margin-trim`: the sides where the children's margins do not meet the panel's edge.
pub(crate) fn margin_trim(value: &str) -> Translation {
    let words = split_value(&value.to_lowercase());
    let words: Vec<&str> = words.iter().map(String::as_str).collect();
    let is_sides = !words.is_empty()
        && words
            .iter()
            .all(|word| TRIMMED.contains(word) || matches!(*word, "block" | "inline"));
    let is_none = words == [NONE];
    if is_none {
        return single(wire::MARGIN_TRIM, WireValue::Null);
    }

    if !is_sides {
        return Err(format!(
            "\"{value}\" is not supported (supported: none, block, inline, {})",
            TRIMMED.join(", ")
        ));
    }

    let sides: Vec<&str> = words
        .into_iter()
        .map(|word| match word {
            "block" => BLOCK_SIDES,
            "inline" => INLINE_SIDES,
            side => side,
        })
        .collect();
    single(wire::MARGIN_TRIM, WireValue::Text(sides.join(" ")))
}

/// `reading-flow`: the order Tab goes through the children in.
pub(crate) fn reading_flow(value: &str) -> Translation {
    keyword(READING_FLOWS, wire::READING_FLOW, value)
}

/// `reading-order`: which child comes first, whatever the flow says.
pub(crate) fn reading_order(value: &str) -> Translation {
    let order = integer(value).ok_or_else(|| format!("\"{value}\" is not an integer"))?;
    single(wire::READING_ORDER, WireValue::Number(order))
}

/// `border-collapse`.
pub(crate) fn border_collapse(value: &str) -> Translation {
    keyword(COLLAPSES, wire::BORDER_COLLAPSE, value)
}

/// `border-spacing`: the space across, and down when it is another.
pub(crate) fn border_spacing(value: &str) -> Translation {
    let words = split_value(value);
    let lengths: Vec<f64> = words
        .iter()
        .filter_map(|word| length(word).filter(|pixels| *pixels >= 0.0))
        .collect();
    let is_usable = (1..=AXES).contains(&words.len()) && lengths.len() == words.len();
    let axes = lengths.first().zip(lengths.last()).filter(|_| is_usable);
    let Some((across, down)) = axes else {
        return Err(format!("\"{value}\" is not one or two lengths"));
    };
    let mut object = JsObject::new();
    object.insert(wire::BORDER_SPACING_X, WireValue::Number(*across));
    object.insert(wire::BORDER_SPACING_Y, WireValue::Number(*down));
    Ok(object)
}

/// `caption-side`.
pub(crate) fn caption_side(value: &str) -> Translation {
    let lower = value.trim().to_lowercase();
    let side = CAPTION_SIDES
        .iter()
        .find(|(written, _)| *written == lower)
        .map(|(_, sent)| *sent)
        .ok_or_else(|| {
            format!("\"{value}\" is not supported (supported: top, bottom, block-start, block-end)")
        })?;
    single(wire::CAPTION_SIDE, WireValue::Text(side.to_owned()))
}

/// `empty-cells`.
pub(crate) fn empty_cells(value: &str) -> Translation {
    keyword(EMPTY_CELLS, wire::EMPTY_CELLS, value)
}

/// `table-layout`.
pub(crate) fn table_layout(value: &str) -> Translation {
    keyword(TABLE_LAYOUTS, wire::TABLE_LAYOUT, value)
}
