//! The translators: a declaration's value in, the style keys it writes out, or the reason it cannot.

pub(crate) mod boxes;
mod containers;
pub(crate) mod grid;
pub(crate) mod images;
mod impossible;
pub(crate) mod interaction;
pub(crate) mod layout;
mod paint;
pub(crate) mod placement;
pub(crate) mod position;
pub(crate) mod shapes;
pub(crate) mod text;

use crate::javascript::number::js_trim;
use crate::javascript::object::JsObject;
use crate::javascript::object::WireValue;
use crate::values::Translation;

pub(crate) use boxes::shadows::text_shadow;
pub(crate) use containers::container;
pub(crate) use containers::container_name;
pub(crate) use containers::container_type;
pub(crate) use impossible::impossible_value;
pub(crate) use layout::sides::{sides, Spacing};
pub(crate) use layout::sizes::size;
pub(crate) use paint::color;
pub(crate) use placement::inset;
pub(crate) use placement::inset_block;
pub(crate) use placement::inset_inline;
pub(crate) use placement::offset;
pub(crate) use placement::order;
pub(crate) use placement::position;
pub(crate) use placement::z_index;

const MAX_BOX_VALUES: usize = 4;

const MAX_GAP_VALUES: usize = 2;

const CONTAINER_NAME_MAX: usize = 4;

const AUTO: &str = "auto";

const CONTAINER_TYPES: &[&str] = &["normal", "size", "inline-size", "scroll-state"];

const GENERIC_FAMILIES: [(&str, &str); 3] = [
    ("monospace", "Monospaced"),
    ("sans-serif", "SansSerif"),
    ("serif", "Serif"),
];

#[expect(
    clippy::unnecessary_wraps,
    reason = "every translator answers a `Translation`"
)]
fn single(key: &'static str, value: WireValue) -> Translation {
    let mut object = JsObject::new();
    object.insert(key, value);
    Ok(object)
}

/// One keyword of a list.
pub(crate) fn keyword(list: &[&str], key: &'static str, value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    if list.contains(&lower.as_str()) {
        return single(key, WireValue::Text(lower));
    }

    Err(format!(
        "\"{value}\" is not supported (supported: {})",
        list.join(", ")
    ))
}
