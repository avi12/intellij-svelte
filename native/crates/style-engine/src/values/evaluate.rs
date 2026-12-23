//! The functions of a value the engine works out before a property reads it: the math functions,
//! `light-dark()`, `color-mix()`, `random-item()` and `ident()`.

mod ident;
pub(crate) mod math;
mod random;
pub(crate) mod shares;
mod text;

pub use crate::values::evaluate::math::Fit;
pub use crate::values::evaluate::random::Draws;
pub(crate) use crate::values::evaluate::text::top_level_arguments;
pub(crate) use crate::values::evaluate::text::{close_paren_of, name_end, string_end};

use crate::values::color::Palette;
use crate::values::evaluate::math::{is_math, read_call, text_of, Scope};
use crate::values::evaluate::random::random_item;
use crate::values::units::Units;
use crate::values::value::parse_color;

const URL: &str = "url";

/// What the functions of a value read of the element it is for.
#[derive(Debug, Clone)]
pub struct Context<'a> {
    /// Whether the IDE's theme is dark.
    pub is_dark: bool,
    /// What the relative units stand for; `None` leaves what is written in them as it is.
    pub units: Option<&'a Units>,
    /// The size of a device pixel in CSS pixels.
    pub device_pixel: f64,
    /// What `currentcolor` and the system colors stand for; `None` where a value has no color, so a
    /// name an author chose is never taken for one.
    pub palette: Option<Palette<'a>>,
    /// Who draws the numbers of `random()`.
    pub draws: Draws<'a>,
    /// How a result is brought into what a property takes.
    pub fit: Fit,
}

impl Default for Context<'_> {
    fn default() -> Self {
        Self {
            is_dark: false,
            units: None,
            device_pixel: 1.0,
            palette: None,
            draws: Draws::default(),
            fit: Fit::Exact,
        }
    }
}

fn math_result(name: &str, inner: &str, context: &Context<'_>) -> Option<String> {
    let scope = Scope {
        context,
        names: &[],
        asks: None,
    };
    text_of(&read_call(name, inner, scope)?, context.fit)
}

// What stands in a function's place, `None` to keep it as written.
fn call_result(name: &str, inner: &str, context: &Context<'_>) -> Option<String> {
    if is_math(name) {
        return math_result(name, inner, context);
    }

    match name {
        "light-dark" => {
            let parts = top_level_arguments(inner);
            let [light, dark] = parts.as_slice() else {
                return None;
            };
            Some(written(if context.is_dark { dark } else { light }, context))
        }
        "ident" => ident::joined(&written(inner, context)),
        "random-item" => random_item(inner, context).map(|item| written(item, context)),
        "color-mix" | "contrast-color" => {
            parse_color(&format!("{name}({})", written(inner, context)))
        }
        _ => None,
    }
}

// The value with every function in it worked out that can be.
fn written(value: &str, context: &Context<'_>) -> String {
    let bytes = value.as_bytes();
    let mut out = String::with_capacity(value.len());
    let mut cursor = 0;
    while let Some(rest) = value.get(cursor..).filter(|rest| !rest.is_empty()) {
        if let Some(end) = string_end(rest) {
            out.push_str(rest.get(..end).unwrap_or_default());
            cursor += end;
            continue;
        }

        let length = name_end(rest);
        let is_other = length == 0;
        if is_other {
            let next = rest.chars().next().map_or(1, char::len_utf8);
            out.push_str(rest.get(..next).unwrap_or_default());
            cursor += next;
            continue;
        }

        let open = cursor + length;
        let name = rest.get(..length).unwrap_or_default();
        let is_call = bytes.get(open) == Some(&b'(');
        if !is_call {
            let color = context
                .palette
                .as_ref()
                .and_then(|palette| palette.color(name, context.is_dark));
            out.push_str(color.unwrap_or(name));
            cursor = open;
            continue;
        }

        let close = close_paren_of(value, open);
        let after = (close + 1).min(value.len());
        let lower = name.to_ascii_lowercase();
        let is_url = lower == URL;
        let inner = value.get(open + 1..close).unwrap_or_default();
        let result = if is_url {
            value.get(cursor..after).map(str::to_owned)
        } else {
            call_result(&lower, inner, context)
        };
        if let Some(result) = result {
            out.push_str(&result);
            cursor = after;
            continue;
        }

        // Kept as written, with what is inside it worked out.
        out.push_str(name);
        out.push('(');
        cursor = open + 1;
    }

    out
}

/// Works out the functions of a value for an element; what the engine cannot work out is left as
/// written, and a calculation with percentages as the shorter calculation it comes to.
pub fn evaluate(value: &str, context: &Context<'_>) -> String {
    let is_plain = context.palette.is_none() && !value.contains('(');
    if is_plain {
        return value.to_owned();
    }

    context.draws.restart();
    written(value, context)
}

/// Works out a value and hands it to `translate`. As on the web, a calculation is never out of a
/// property's range: one it refuses is tried again rounded, and with nothing below zero.
pub(crate) fn evaluate_fitted<T, E>(
    value: &str,
    context: &Context<'_>,
    translate: impl Fn(&str) -> Result<T, E>,
) -> Result<T, E> {
    let exact = evaluate(value, context);
    translate(&exact).or_else(|refused| {
        let translate = |text: &str| translate(text).ok();
        refitted(value, context, translate).ok_or(refused)
    })
}

/// What `translate` makes of a value whose calculations are moved into the property's range, once
/// it has refused them as they are.
pub(crate) fn refitted<T>(
    value: &str,
    context: &Context<'_>,
    translate: impl Fn(&str) -> Option<T>,
) -> Option<T> {
    let has_functions = value.contains('(');
    if !has_functions {
        return None;
    }

    let exact = evaluate(value, context);
    for fit in [Fit::Whole, Fit::Positive, Fit::Count] {
        let moved = evaluate(
            value,
            &Context {
                fit,
                ..context.clone()
            },
        );
        let has_moved = moved != exact;
        if !has_moved {
            continue;
        }

        if let Some(found) = translate(&moved) {
            return Some(found);
        }
    }

    None
}

/// Works out the functions of a value that depend on no element, `light-dark()` by the theme.
pub fn evaluate_value(value: &str, is_dark: bool) -> String {
    let context = Context {
        is_dark,
        ..Context::default()
    };
    evaluate(value, &context)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn evaluates_math_and_theme_functions() {
        assert_eq!(evaluate_value("calc(10px + 2 * 3px)", false), "16px");
        assert_eq!(evaluate_value("min(10px, 4px) max(1, 2)", false), "4px 2");
        assert_eq!(evaluate_value("clamp(1px, 50px, 20px)", false), "20px");
        assert_eq!(evaluate_value("light-dark(white, black)", true), "black");
        assert_eq!(evaluate_value("calc(1em + 2px)", false), "calc(1em + 2px)");
        assert_eq!(
            evaluate_value("color-mix(in srgb, red, blue)", false),
            "#800080"
        );
        assert_eq!(
            evaluate_value("color-mix(in srgb, red 25%, transparent)", false),
            "#ff000040"
        );
    }
}
