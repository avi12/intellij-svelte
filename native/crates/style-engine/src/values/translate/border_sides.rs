//! The borders of one side, `border-left` and its logical names (left to right, top to bottom).

use crate::javascript::object::JsObject;
use crate::values::keys::wire;
use crate::values::translate::border;
use crate::values::Translation;

// The shorthand of the whole border, written to the keys of some of its sides.
fn sides(value: &str, written: &[(&'static str, &'static str)]) -> Translation {
    let whole = border(value)?;
    let mut object = JsObject::new();
    for (width, color) in written {
        if let Some(found) = whole.get(wire::BORDER_WIDTH) {
            object.insert(*width, found.clone());
        }

        if let Some(found) = whole.get(wire::BORDER_COLOR) {
            object.insert(*color, found.clone());
        }
    }

    Ok(object)
}

const TOP: (&str, &str) = (wire::BORDER_TOP_WIDTH, wire::BORDER_TOP_COLOR);
const RIGHT: (&str, &str) = (wire::BORDER_RIGHT_WIDTH, wire::BORDER_RIGHT_COLOR);
const BOTTOM: (&str, &str) = (wire::BORDER_BOTTOM_WIDTH, wire::BORDER_BOTTOM_COLOR);
const LEFT: (&str, &str) = (wire::BORDER_LEFT_WIDTH, wire::BORDER_LEFT_COLOR);

/// Every key one side has: what `border`, `border-width` and `border-color` write over.
pub(crate) const SIDE_WIDTHS: [&str; 4] = [TOP.0, RIGHT.0, BOTTOM.0, LEFT.0];
/// The colors of the sides.
pub(crate) const SIDE_COLORS: [&str; 4] = [TOP.1, RIGHT.1, BOTTOM.1, LEFT.1];

/// `border-top`.
pub(crate) fn border_top(value: &str) -> Translation {
    sides(value, &[TOP])
}

/// `border-right`.
pub(crate) fn border_right(value: &str) -> Translation {
    sides(value, &[RIGHT])
}

/// `border-bottom`.
pub(crate) fn border_bottom(value: &str) -> Translation {
    sides(value, &[BOTTOM])
}

/// `border-left`.
pub(crate) fn border_left(value: &str) -> Translation {
    sides(value, &[LEFT])
}

/// `border-block`: the top and the bottom.
pub(crate) fn border_block(value: &str) -> Translation {
    sides(value, &[TOP, BOTTOM])
}

/// `border-inline`: the left and the right.
pub(crate) fn border_inline(value: &str) -> Translation {
    sides(value, &[LEFT, RIGHT])
}
