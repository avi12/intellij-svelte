//! `color-mix()`, in any of the color spaces.

use crate::javascript::number::is_decimal;
use crate::javascript::number::is_js_space;
use crate::javascript::number::js_number;
use crate::javascript::number::js_round;
use crate::values::color::space::from_srgb;
use crate::values::color::space::space_of;
use crate::values::color::space::to_srgb;
use crate::values::color::space::Space;
use crate::values::evaluate::BYTE;
use crate::values::evaluate::FULL_PERCENT;
use crate::values::evaluate::HALF;
use crate::values::value::channels_of;
use crate::values::value::hex_of;

const TURN: f64 = 360.0;
const HALF_TURN: f64 = 180.0;

// `red 30%`: the color and its share; the share is the number after the last space.
fn mix_operand(part: &str) -> Option<([f64; 4], Option<f64>)> {
    let share = part.strip_suffix('%').and_then(|body| {
        let space = body.rfind(is_js_space)?;
        let number = body.get(space + 1..)?;
        if !is_decimal(number, true) {
            return None;
        }

        let color_end = body.get(..=space)?.trim_end_matches(is_js_space).len();
        Some((color_end, js_number(number)))
    });
    match share {
        Some((color_end, amount)) => Some((channels_of(part.get(..color_end)?)?, Some(amount))),
        None => Some((channels_of(part)?, None)),
    }
}

// `in oklch`; the way round the hue circle is always the shorter one.
fn mix_space(text: &str) -> Option<Space> {
    let lower = text.to_ascii_lowercase();
    let mut words = lower.split(is_js_space).filter(|word| !word.is_empty());
    let is_in = words.next() == Some("in");
    let space = space_of(words.next()?)?;
    let is_plain = words.next().is_none() && space != Space::DisplayP3;
    (is_in && is_plain).then_some(space)
}

fn in_space(space: Space, [red, green, blue, _]: [f64; 4]) -> [f64; 3] {
    from_srgb(space, [red / BYTE, green / BYTE, blue / BYTE])
}

pub(crate) fn color_mix(parts: &[&str]) -> Option<String> {
    let [space, first, second] = parts else {
        return None;
    };
    let space = mix_space(space)?;

    let (first, first_share) = mix_operand(first)?;
    let (second, second_share) = mix_operand(second)?;
    let known =
        first_share.unwrap_or_else(|| second_share.map_or(HALF, |share| FULL_PERCENT - share));
    let other = second_share.unwrap_or(FULL_PERCENT - known);
    let total = known + other;
    let (first_weight, second_weight) = (known / total, other / total);
    let [_, _, _, alpha_a] = first;
    let [_, _, _, alpha_b] = second;
    let alpha = alpha_a * first_weight + alpha_b * second_weight;
    let is_transparent = alpha == 0.0;
    let mut mixed = [0.0; 3];
    let pairs = in_space(space, first)
        .into_iter()
        .zip(in_space(space, second));
    for (i_channel, (slot, (left, mut right))) in mixed.iter_mut().zip(pairs).enumerate() {
        let is_space_hue_channel_i_channel = space.hue_channel() == Some(i_channel);
        if is_space_hue_channel_i_channel {
            // A hue is not premultiplied, and goes the shorter way.
            let turn = right - left;
            let is_turn_half_turn = turn > HALF_TURN;
            let is_turn_below_half = turn < -HALF_TURN;
            if is_turn_half_turn {
                right -= TURN;
            } else if is_turn_below_half {
                right += TURN;
            }

            *slot = left * first_weight + right * second_weight;
        } else if !is_transparent {
            *slot = (left * alpha_a * first_weight + right * alpha_b * second_weight) / alpha;
        }
    }

    let mut out = String::from("#");
    for channel in to_srgb(space, mixed) {
        out.push_str(&hex_of(js_round(channel * BYTE).clamp(0.0, BYTE)));
    }

    let is_translucent = js_round(alpha) != BYTE;
    if is_translucent {
        out.push_str(&hex_of(js_round(alpha).clamp(0.0, BYTE)));
    }

    Some(out)
}
