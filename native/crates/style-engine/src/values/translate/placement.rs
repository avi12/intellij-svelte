//! Where an element sits outside the flow of its panel, which line it takes, what paints on top,
//! and the named areas of a grid.

use crate::javascript::number::is_decimal;
use crate::javascript::number::js_number;
use crate::javascript::number::js_trim;
use crate::javascript::object::JsObject;
use crate::javascript::object::WireValue;
use crate::values::keys::wire;
use crate::values::translate::keyword;
use crate::values::translate::single;
use crate::values::translate::AUTO;
use crate::values::translate::DIRECTIONS;
use crate::values::translate::MAX_BOX_VALUES;
use crate::values::translate::MAX_GAP_VALUES;
use crate::values::value::parse_length;
use crate::values::value::split_value;
use crate::values::Translation;

/// The values of `position` the host lays out.
pub(crate) const POSITIONS: &[&str] = &["static", "relative", "absolute"];

/// The values of `flex-wrap`.
pub(crate) const WRAPS: &[&str] = &["nowrap", "wrap", "wrap-reverse"];

/// The values of `overflow` that Swing already does: it clips every child to its parent.
const CLIPPED: &[&str] = &["hidden", "clip"];

/// The four offsets, in the order `inset` lists them.
pub(crate) const OFFSETS: [&str; 4] = [wire::TOP, wire::RIGHT, wire::BOTTOM, wire::LEFT];

/// A value web CSS has that cannot work in an IDE panel, and why: the build warns and goes on.
pub(crate) const IMPOSSIBLE_VALUES: [(&str, &str, &str); 8] = [
    (
        "position",
        "fixed",
        "a plugin's UI lives inside an IDE panel, not a page with a viewport (write position: absolute, which places it in its panel)",
    ),
    (
        "position",
        "sticky",
        "a Swing scroll pane moves its content as one picture, so no child can hold still in it",
    ),
    (
        "overflow",
        "visible",
        "Swing clips every element to its own bounds, so overflowing content is cut as with hidden",
    ),
    (
        "overflow",
        "scroll",
        "a panel cannot scroll by itself in Swing: put the content in a scroll pane element",
    ),
    (
        "overflow-x",
        "visible",
        "Swing clips every element to its own bounds, so overflowing content is cut as with hidden",
    ),
    (
        "overflow-x",
        "scroll",
        "a panel cannot scroll by itself in Swing: put the content in a scroll pane element",
    ),
    (
        "overflow-y",
        "visible",
        "Swing clips every element to its own bounds, so overflowing content is cut as with hidden",
    ),
    (
        "overflow-y",
        "scroll",
        "a panel cannot scroll by itself in Swing: put the content in a scroll pane element",
    ),
];

/// Why this value of the property cannot work here, if it cannot: any of its words may be why.
pub(crate) fn impossible_value(property: &str, value: &str) -> Option<&'static str> {
    split_value(value)
        .iter()
        .find_map(|part| impossible_word(property, part))
}

fn impossible_word(property: &str, word: &str) -> Option<&'static str> {
    let lower = word.to_lowercase();
    // `auto` scrolls when the content is larger, so it is explained as scroll is.
    let is_property_starts_with_overflow = property.starts_with("overflow") && lower == AUTO;
    let lookup = if is_property_starts_with_overflow {
        "scroll"
    } else {
        lower.as_str()
    };
    IMPOSSIBLE_VALUES
        .iter()
        .find(|(name, impossible, _)| *name == property && *impossible == lookup)
        .map(|(_, _, reason)| *reason)
}

fn refused(property: &str, value: &str) -> Option<String> {
    impossible_value(property, value)
        .map(|reason| format!("\"{value}\" cannot work here: {reason}"))
}

/// `position`: static, relative or absolute; fixed and sticky are explained.
pub(crate) fn position(value: &str) -> Translation {
    if let Some(reason) = refused("position", value) {
        return Err(reason);
    }

    keyword(POSITIONS, wire::POSITION, value, false)
}

fn overflow_of(property: &str, value: &str) -> Translation {
    for part in split_value(value) {
        if let Some(reason) = refused(property, &part) {
            return Err(reason);
        }

        let is_clipped = CLIPPED.contains(&part.to_lowercase().as_str());
        if !is_clipped {
            return Err(format!(
                "\"{part}\" is not supported (supported: hidden, clip)"
            ));
        }
    }

    // Swing clips every child to its parent already: nothing to send.
    Ok(JsObject::new())
}

/// `overflow`: one or two of hidden and clip, which Swing does already.
pub(crate) fn overflow(value: &str) -> Translation {
    let count = split_value(value).len();
    if !(1..=MAX_GAP_VALUES).contains(&count) {
        return Err(format!("\"{value}\" is not one or two overflow keywords"));
    }

    overflow_of("overflow", value)
}

/// `overflow-x`.
pub(crate) fn overflow_x(value: &str) -> Translation {
    overflow_of("overflow-x", value)
}

/// `overflow-y`.
pub(crate) fn overflow_y(value: &str) -> Translation {
    overflow_of("overflow-y", value)
}

// One offset: a length in px that may be negative, or `auto` (none).
fn offset_of(part: &str) -> Option<WireValue> {
    let lower = part.to_lowercase();
    let is_lower_auto = lower == AUTO;
    if is_lower_auto {
        return Some(WireValue::Null);
    }

    parse_length(&lower).map(WireValue::Number)
}

fn offsets(keys: &[&'static str], value: &str, count: usize) -> Translation {
    let parts = split_value(value);
    let values: Vec<WireValue> = parts.iter().filter_map(|part| offset_of(part)).collect();
    let is_valid = (1..=count).contains(&parts.len()) && values.len() == parts.len();
    if !is_valid {
        return Err(format!(
            "\"{value}\" is not up to {count} lengths in px or auto"
        ));
    }

    let mut object = JsObject::new();
    for (i_key, key) in keys.iter().enumerate() {
        // As margin does: right copies top, bottom copies top, left copies right.
        let source = match i_key {
            _ if i_key < values.len() => i_key,
            1 | 2 => 0,
            _ => 1.min(values.len() - 1),
        };
        if let Some(found) = values.get(source) {
            object.insert(*key, found.clone());
        }
    }

    Ok(object)
}

/// `top`, `right`, `bottom`, `left` and the logical one-side insets.
pub(crate) fn offset(key: &'static str, value: &str) -> Translation {
    offsets(&[key], value, 1)
}

/// `inset`: one to four offsets, as `margin` reads them.
pub(crate) fn inset(value: &str) -> Translation {
    let count = split_value(value).len();
    let is_box = (1..=MAX_BOX_VALUES).contains(&count);
    if !is_box {
        return Err(format!(
            "\"{value}\" is not one to four lengths in px or auto"
        ));
    }

    offsets(&OFFSETS, value, MAX_BOX_VALUES)
}

/// `inset-inline`: left and right.
pub(crate) fn inset_inline(value: &str) -> Translation {
    offsets(&[wire::LEFT, wire::RIGHT], value, MAX_GAP_VALUES)
}

/// `inset-block`: top and bottom.
pub(crate) fn inset_block(value: &str) -> Translation {
    offsets(&[wire::TOP, wire::BOTTOM], value, MAX_GAP_VALUES)
}

fn integer_of(value: &str) -> Option<f64> {
    let text = js_trim(value);
    let is_integer = is_decimal(text, true) && !text.contains('.');
    is_integer.then(|| js_number(text))
}

/// `z-index`: an integer, or `auto` (the order of the markup).
pub(crate) fn z_index(value: &str) -> Translation {
    let is_auto = js_trim(value).to_lowercase() == AUTO;
    if is_auto {
        return single(wire::Z_INDEX, WireValue::Null);
    }

    integer_of(value).map_or_else(
        || Err(format!("\"{value}\" is not an integer or auto")),
        |number| single(wire::Z_INDEX, WireValue::Number(number)),
    )
}

/// `order`: an integer; children are laid out by it, then by the markup.
pub(crate) fn order(value: &str) -> Translation {
    integer_of(value).map_or_else(
        || Err(format!("\"{value}\" is not an integer")),
        |number| single(wire::ORDER, WireValue::Number(number)),
    )
}

/// `flex-wrap`.
pub(crate) fn flex_wrap(value: &str) -> Translation {
    keyword(WRAPS, wire::FLEX_WRAP, value, false)
}

/// `flex-flow`: a direction, a wrap, or both.
pub(crate) fn flex_flow(value: &str) -> Translation {
    let mut object = JsObject::new();
    let parts = split_value(value);
    let is_count_valid = (1..=MAX_GAP_VALUES).contains(&parts.len());
    if !is_count_valid {
        return Err(format!("\"{value}\" is not a direction and a wrap"));
    }

    for part in &parts {
        let lower = part.to_lowercase();
        if WRAPS.contains(&lower.as_str()) {
            object.insert(wire::FLEX_WRAP, WireValue::Text(lower));
            continue;
        }

        let direction = keyword(DIRECTIONS, wire::FLEX_DIRECTION, part, false).map_err(|_| {
            format!(
                "\"{part}\" is not supported (supported: row, column, nowrap, wrap, wrap-reverse)"
            )
        })?;
        object.assign(&direction);
    }

    Ok(object)
}

/// `grid-template-areas`: one quoted row of names each, every row as wide; `none` takes it out.
pub(crate) fn grid_template_areas(value: &str) -> Translation {
    let is_none = js_trim(value).to_lowercase() == "none";
    if is_none {
        return single(wire::GRID_AREAS, WireValue::Null);
    }

    let mut rows = Vec::new();
    let mut width = None;
    for part in split_value(value) {
        let unquoted = part
            .strip_prefix('"')
            .and_then(|rest| rest.strip_suffix('"'))
            .or_else(|| {
                part.strip_prefix('\'')
                    .and_then(|rest| rest.strip_suffix('\''))
            });
        let Some(row) = unquoted else {
            return Err(format!("{part} is not a quoted row of area names"));
        };

        let names: Vec<&str> = row.split_whitespace().collect();
        let is_ragged = width.is_some_and(|columns| columns != names.len()) || names.is_empty();
        if is_ragged {
            return Err(format!(
                "the rows of \"{value}\" do not all have the same number of columns"
            ));
        }

        width = Some(names.len());
        rows.push(names.join(" "));
    }

    if rows.is_empty() {
        return Err("no row was given".to_owned());
    }

    single(wire::GRID_AREAS, WireValue::List(rows))
}

/// `grid-area`: the name of an area of the parent's `grid-template-areas`; `auto` takes it out.
pub(crate) fn grid_area(value: &str) -> Translation {
    let text = js_trim(value);
    let is_text_to_lowercase_auto = text.to_lowercase() == AUTO;
    if is_text_to_lowercase_auto {
        return single(wire::GRID_AREA, WireValue::Null);
    }

    let is_name = text
        .chars()
        .next()
        .is_some_and(|first| first.is_alphabetic() || first == '_')
        && text
            .chars()
            .all(|character| character.is_alphanumeric() || character == '-' || character == '_');
    if !is_name {
        return Err(format!(
            "\"{value}\" is not supported (supported: the name of an area of the parent's grid-template-areas)"
        ));
    }

    single(wire::GRID_AREA, WireValue::Text(text.to_owned()))
}
