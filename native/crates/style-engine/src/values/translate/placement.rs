//! Where an element sits outside the flow of its panel, which line it takes and what paints on
//! top.

pub(crate) mod anchor_lengths;
pub(crate) mod anchors;
mod area;
pub(crate) mod columns;
pub(crate) mod float_shape;
pub(crate) mod rules;

use crate::javascript::number::is_decimal;
use crate::javascript::number::js_number;
use crate::javascript::number::js_trim;
use crate::javascript::object::JsObject;
use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::translate::keyword;
use crate::values::translate::placement::anchor_lengths::{inset_length, Axis};
use crate::values::translate::single;
use crate::values::translate::AUTO;
use crate::values::translate::MAX_BOX_VALUES;
use crate::values::translate::MAX_GAP_VALUES;
use crate::values::value::split_value;
use crate::values::Translation;

/// The values of `position` the host lays out.
pub(crate) const POSITIONS: &[&str] = &["static", "relative", "absolute", "fixed", "sticky"];

/// The four offsets, in the order `inset` lists them.
pub(crate) const OFFSETS: [&str; 4] = [wire::TOP, wire::RIGHT, wire::BOTTOM, wire::LEFT];

/// `position`.
pub(crate) fn position(value: &str) -> Translation {
    keyword(POSITIONS, wire::POSITION, value)
}

// One offset: a length, a share of the panel or a side of an anchor, below zero too, or `auto`.
fn offset_of(key: &str, part: &str) -> Option<WireValue> {
    if part.eq_ignore_ascii_case(AUTO) {
        return Some(WireValue::Null);
    }

    inset_length(part, Axis::of_key(key)).map(|length| length.to_wire())
}

fn offsets(keys: &[&'static str], value: &str, count: usize) -> Translation {
    let parts = split_value(value);
    let is_countable = (1..=count).contains(&parts.len());
    let mut object = JsObject::new();
    for (i_key, key) in keys.iter().enumerate() {
        // As margin does: right copies top, bottom copies top, left copies right.
        let source = match i_key {
            _ if i_key < parts.len() => i_key,
            1 | 2 => 0,
            _ => 1.min(parts.len().saturating_sub(1)),
        };
        let found = parts
            .get(source)
            .filter(|_| is_countable)
            .and_then(|part| offset_of(key, part))
            .ok_or_else(|| {
                format!("\"{value}\" is not up to {count} lengths, percentages, anchor() or auto")
            })?;
        object.insert(*key, found);
    }

    Ok(object)
}

/// `top`, `right`, `bottom`, `left` and the logical one-side insets.
pub(crate) fn offset(key: &'static str, value: &str) -> Translation {
    offsets(&[key], value, 1)
}

/// `inset`: one to four offsets, as `margin` reads them.
pub(crate) fn inset(value: &str) -> Translation {
    let count = split_value(value).len();
    let is_box = (1..=MAX_BOX_VALUES).contains(&count);
    if !is_box {
        return Err(format!(
            "\"{value}\" is not one to four lengths, percentages, anchor() or auto"
        ));
    }

    offsets(&OFFSETS, value, MAX_BOX_VALUES)
}

/// `inset-inline`: left and right.
pub(crate) fn inset_inline(value: &str) -> Translation {
    offsets(&[wire::LEFT, wire::RIGHT], value, MAX_GAP_VALUES)
}

/// `inset-block`: top and bottom.
pub(crate) fn inset_block(value: &str) -> Translation {
    offsets(&[wire::TOP, wire::BOTTOM], value, MAX_GAP_VALUES)
}

fn integer_of(value: &str) -> Option<f64> {
    let text = js_trim(value);
    let is_integer = is_decimal(text, true) && !text.contains('.');
    is_integer.then(|| js_number(text))
}

/// `z-index`: an integer, or `auto` (the order of the markup).
pub(crate) fn z_index(value: &str) -> Translation {
    let is_auto = js_trim(value).to_lowercase() == AUTO;
    if is_auto {
        return single(wire::Z_INDEX, WireValue::Null);
    }

    integer_of(value).map_or_else(
        || Err(format!("\"{value}\" is not an integer or auto")),
        |number| single(wire::Z_INDEX, WireValue::Number(number)),
    )
}

/// `order`: an integer; children are laid out by it, then by the markup.
pub(crate) fn order(value: &str) -> Translation {
    integer_of(value).map_or_else(
        || Err(format!("\"{value}\" is not an integer")),
        |number| single(wire::ORDER, WireValue::Number(number)),
    )
}
