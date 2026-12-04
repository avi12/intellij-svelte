//! `color-mix()` in the sRGB space.

use crate::javascript::number::is_decimal;
use crate::javascript::number::is_js_space;
use crate::javascript::number::js_number;
use crate::javascript::number::js_round;
use crate::values::evaluate::BYTE;
use crate::values::evaluate::COLOR_CHANNELS;
use crate::values::evaluate::FULL_PERCENT;
use crate::values::evaluate::HALF;
use crate::values::value::channels_of;
use crate::values::value::hex_of;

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

fn is_srgb_space(space: &str) -> bool {
    let lower = space.to_ascii_lowercase();
    lower.strip_prefix("in").is_some_and(|rest| {
        let words = rest.trim_start_matches(is_js_space);
        words.len() < rest.len() && words == "srgb"
    })
}

pub(crate) fn color_mix(parts: &[&str]) -> Option<String> {
    let [space, first, second] = parts else {
        return None;
    };
    if !is_srgb_space(space) {
        return None;
    }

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
    let mut out = String::from("#");
    for (left, right) in first.iter().zip(second.iter()).take(COLOR_CHANNELS) {
        let premultiplied = left * alpha_a * first_weight + right * alpha_b * second_weight;
        let is_transparent = alpha == 0.0;
        let channel = if is_transparent {
            0.0
        } else {
            js_round(premultiplied / alpha).clamp(0.0, BYTE)
        };
        out.push_str(&hex_of(channel));
    }

    let is_translucent = js_round(alpha) != BYTE;
    if is_translucent {
        out.push_str(&hex_of(js_round(alpha).clamp(0.0, BYTE)));
    }

    Some(out)
}
