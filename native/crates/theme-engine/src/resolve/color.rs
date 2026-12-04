//! Colours: hex, `light-dark` pairs, palette names and per-side values.

use serde_json::Value;
use style_engine::javascript::js_trim;

use crate::model::{color_error, Context, Side};
use crate::Result;

pub(crate) const LIGHT_DARK_PREFIX: &str = "light-dark(";

const SHORT_HEX_LENGTH: usize = 3;
const PLAIN_HEX_LENGTH: usize = 6;
const ALPHA_HEX_LENGTH: usize = 8;

// The digits of a `#` followed by one or more hex digits, as a half of a pair is written.
fn digits_of(text: &str) -> Option<&str> {
    text.strip_prefix('#')
        .filter(|digits| !digits.is_empty() && digits.bytes().all(|byte| byte.is_ascii_hexdigit()))
}

/// Whether a text is `#rgb`, `#rrggbb` or `#rrggbbaa`.
pub(crate) fn is_hex_color(text: &str) -> bool {
    let lengths = [SHORT_HEX_LENGTH, PLAIN_HEX_LENGTH, ALPHA_HEX_LENGTH];
    digits_of(text).is_some_and(|digits| lengths.contains(&digits.len()))
}

fn pair_of(value: &str) -> Option<(&str, &str)> {
    let (prefix, rest) = value.split_at_checked(LIGHT_DARK_PREFIX.len())?;
    if !prefix.eq_ignore_ascii_case(LIGHT_DARK_PREFIX) {
        return None;
    }

    let (light, dark) = rest.strip_suffix(')')?.split_once(',')?;
    let (light, dark) = (js_trim(light), js_trim(dark));
    let is_pair = digits_of(light).is_some() && digits_of(dark).is_some();
    is_pair.then_some((light, dark))
}

// The side's half of a `light-dark(light, dark)` value.
fn pick_side(value: &str, side: Side) -> &str {
    match pair_of(value) {
        Some((light, dark)) => match side {
            Side::Light => light,
            Side::Dark => dark,
        },
        None => value,
    }
}

/// A per-side value's half for one side; `None` is `undefined`.
pub(crate) fn of_side(value: &Value, side: Side) -> Option<&Value> {
    let per_side = value.as_object().filter(|entries| {
        entries.contains_key(Side::Light.name()) || entries.contains_key(Side::Dark.name())
    });
    match per_side {
        Some(entries) => entries.get(side.name()),
        None => Some(value),
    }
}

/// A colour of the theme JSON: a hex colour (the side of a pair picked) or a palette name.
pub(crate) fn theme_color<'a>(
    context: Context<'_>,
    value: Option<&'a Value>,
    place: &str,
) -> Result<&'a str> {
    let Some(written) = value.and_then(Value::as_str) else {
        return Err(color_error(context, place, value));
    };
    let picked = pick_side(written, context.side);
    let is_valid = context.palette_entry(picked).is_some() || is_hex_color(picked);
    if !is_valid {
        return Err(color_error(context, place, value));
    }

    Ok(picked)
}

/// A colour of the colour scheme file: hex digits without `#`, a palette name looked up.
pub(crate) fn editor_color(
    context: Context<'_>,
    value: &Value,
    place: &str,
    is_alpha_allowed: bool,
) -> Result<String> {
    let named = value
        .as_str()
        .and_then(|name| context.palette_entry(name))
        .unwrap_or(value);
    let hex = theme_color(context.without_palette(), Some(named), place)?;
    let digits = hex.get(1..).unwrap_or_default();
    let is_too_long = digits.len() > PLAIN_HEX_LENGTH && !is_alpha_allowed;
    if is_too_long {
        return Err(context.error(&format!(
            "{place} is \"{}\", but the editor scheme has no transparency here: write #rrggbb",
            value.as_str().unwrap_or_default()
        )));
    }

    let is_short = digits.len() == SHORT_HEX_LENGTH;
    let full: String = if is_short {
        digits.chars().flat_map(|digit| [digit, digit]).collect()
    } else {
        digits.to_owned()
    };
    Ok(full.to_ascii_lowercase())
}
