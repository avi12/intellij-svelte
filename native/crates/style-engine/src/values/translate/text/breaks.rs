//! Where the children of a panel with columns may go on in the next column.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::translate::text::words::{keys, text, unsupported};
use crate::values::Translation;

const AUTO: &str = "auto";
const AVOID: &str = "avoid";
const AVOID_COLUMN: &str = "avoid-column";
const COLUMN: &str = "column";

fn joint(key: &'static str, value: &str) -> Translation {
    let written = match js_trim(value).to_lowercase().as_str() {
        AUTO => WireValue::Null,
        AVOID | AVOID_COLUMN => text(AVOID),
        COLUMN | "always" | "all" => text(COLUMN),
        _ => {
            return Err(unsupported(
                value,
                &[AUTO, AVOID, AVOID_COLUMN, COLUMN, "always"],
            ))
        }
    };
    Ok(keys([(key, written)]))
}

/// `break-before`: whether a child starts a column, or stays in that of the child before it.
pub(crate) fn break_before(value: &str) -> Translation {
    joint(wire::BREAK_BEFORE, value)
}

/// `break-after`: whether the next child starts a column, or stays in that of this one.
pub(crate) fn break_after(value: &str) -> Translation {
    joint(wire::BREAK_AFTER, value)
}

/// `break-inside`: a component is never cut in two, which is all `avoid` asks for and what `auto`
/// leaves open.
pub(crate) fn break_inside(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_known = matches!(lower.as_str(), AUTO | AVOID | AVOID_COLUMN);
    is_known
        .then(JsObject::new)
        .ok_or_else(|| unsupported(value, &[AUTO, AVOID, AVOID_COLUMN]))
}
