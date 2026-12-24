//! Margins, paddings and gaps: one length for each side, in the order CSS lists them.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::read::length_percentage;
use crate::values::translate::placement::anchor_lengths::{sized_length, Axis};
use crate::values::value::split_value;
use crate::values::Translation;

const AUTO: &str = "auto";
const NORMAL: &str = "normal";

/// What the lengths of a [`sides`] value are.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Spacing {
    /// Outside a child: may be negative, or `auto`.
    Margin,
    /// Inside a panel: never negative.
    Padding,
    /// Between children: never negative; `normal` is what the kind of panel has by itself.
    Gap,
}

impl Spacing {
    fn read(self, key: &str, text: &str) -> Option<WireValue> {
        let lower = js_trim(text).to_lowercase();
        match (self, lower.as_str()) {
            (Self::Margin, AUTO) => return Some(WireValue::Text(lower)),
            (Self::Gap, NORMAL) => return Some(WireValue::Null),
            _ => {}
        }

        let length = match self {
            Self::Margin => sized_length(js_trim(text), Axis::of_key(key))?,
            _ => length_percentage(&lower)?,
        };
        let is_usable = self == Self::Margin || !length.is_negative();
        is_usable.then(|| length.to_wire())
    }

    fn taken(self) -> &'static str {
        match self {
            Self::Margin => "a length, a percentage, anchor-size() or \"auto\"",
            Self::Padding => "a length or a percentage, zero or more",
            Self::Gap => "a length or a percentage, zero or more, or \"normal\"",
        }
    }
}

// What is written for a side; a missing one is copied: right and bottom from top, left from right.
fn given(parts: &[String], i_side: usize) -> Option<&String> {
    let i_copied = i_side.saturating_sub(2);
    parts
        .get(i_side)
        .or_else(|| parts.get(i_copied))
        .or_else(|| parts.first())
}

/// One length for every key, or fewer, those left out copied as CSS does: `margin`, `padding-inline`,
/// `gap`, and a single side.
pub(crate) fn sides(spacing: Spacing, keys: &[&'static str], value: &str) -> Translation {
    let parts = split_value(value);
    let refusal = || {
        let count = match keys.len() {
            1 => String::new(),
            many => format!(" (up to {many} of them)"),
        };
        format!("\"{value}\" is not {}{count}", spacing.taken())
    };
    let is_countable = (1..=keys.len()).contains(&parts.len());
    if !is_countable {
        return Err(refusal());
    }

    let mut object = JsObject::new();
    for (i_side, key) in keys.iter().enumerate() {
        let length = given(&parts, i_side)
            .and_then(|part| spacing.read(key, part))
            .ok_or_else(refusal)?;
        object.insert(*key, length);
    }

    Ok(object)
}
