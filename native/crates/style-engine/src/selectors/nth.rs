//! `:nth-child(An+B of S)` and its kin: the positions they pick.

use std::sync::Arc;

use crate::selectors::ComplexSelector;

/// The functional pseudo-classes that count siblings, by name.
pub(crate) const NTH_PSEUDOS: [&str; 4] = [
    "nth-child",
    "nth-last-child",
    "nth-of-type",
    "nth-last-of-type",
];

/// The positions `A × n + B` for n from 0, counted from 1.
#[derive(Debug, Clone)]
pub struct Nth {
    /// The step `A`.
    pub step: i64,
    /// The offset `B`.
    pub offset: i64,
    /// Counted from the last sibling (`nth-last-*`).
    pub is_from_end: bool,
    /// Only siblings with the same tag count (`*-of-type`).
    pub is_of_type: bool,
    /// `of S`: only siblings that one of the selectors picks count, and the element is one of them.
    pub among: Option<Arc<[ComplexSelector]>>,
}

impl Nth {
    /// Whether the 1-based position is one of `A × n + B`.
    pub fn includes(&self, position: i64) -> bool {
        let distance = position - self.offset;
        let is_step = self.step == 0;
        if is_step {
            return distance == 0;
        }

        distance % self.step == 0 && distance / self.step >= 0
    }
}

// A number of `An+B`, where an empty or lone sign means one.
fn number(text: &str, is_step: bool) -> Option<i64> {
    let is_unit = is_step && matches!(text, "" | "+" | "-");
    if is_unit {
        let is_negative = text == "-";
        return Some(if is_negative { -1 } else { 1 });
    }

    text.strip_prefix('+').unwrap_or(text).parse().ok()
}

/// `odd`, `even`, `3`, `2n`, `-n+3`, `2n - 1`: the step and the offset.
pub(crate) fn positions(written: &str) -> Option<(i64, i64)> {
    let text: String = written
        .chars()
        .filter(|character| !character.is_whitespace())
        .collect::<String>()
        .to_lowercase();
    match text.as_str() {
        "odd" => return Some((2, 1)),
        "even" => return Some((2, 0)),
        _ => {}
    }

    let Some((step, offset)) = text.split_once('n') else {
        return number(&text, false).map(|offset| (0, offset));
    };

    let offset = if offset.is_empty() {
        Some(0)
    } else {
        number(offset, false)
    };
    number(step, true).zip(offset)
}
