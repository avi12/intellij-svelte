//! How an element's picture is put over what is behind it: how much of it shows, and how the two mix.

use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::read::number_or_percentage;
use crate::values::translate::{keyword, single};
use crate::values::Translation;

/// The ways two pictures mix, of `background-blend-mode` and `mix-blend-mode`.
pub(crate) const BLEND_MODES: &[&str] = &[
    "normal",
    "multiply",
    "screen",
    "overlay",
    "darken",
    "lighten",
    "color-dodge",
    "color-burn",
    "hard-light",
    "soft-light",
    "difference",
    "exclusion",
    "hue",
    "saturation",
    "color",
    "luminosity",
];
/// Those of an element alone: the light of both is added, or the shade of both.
const ADDING_MODES: [&str; 2] = ["plus-lighter", "plus-darker"];
const ISOLATIONS: &[&str] = &["auto", "isolate"];

/// `opacity`: a number or a percentage, held between 0 and 1.
pub(crate) fn opacity(value: &str) -> Translation {
    number_or_percentage(value).map_or_else(
        || Err(format!("\"{value}\" is not a number or a percentage")),
        |share| single(wire::OPACITY, WireValue::Number(share.clamp(0.0, 1.0))),
    )
}

/// `mix-blend-mode`: how the element mixes with what its panel painted before it.
pub(crate) fn mix_blend_mode(value: &str) -> Translation {
    let modes: Vec<&str> = BLEND_MODES.iter().chain(&ADDING_MODES).copied().collect();
    keyword(&modes, wire::MIX_BLEND_MODE, value, false)
}

/// `isolation`: `isolate` keeps what is inside from mixing with what is behind.
pub(crate) fn isolation(value: &str) -> Translation {
    keyword(ISOLATIONS, wire::ISOLATION, value, false)
}
