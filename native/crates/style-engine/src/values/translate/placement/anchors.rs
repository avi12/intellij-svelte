//! Anchor positioning: what an element is called for others to be placed by, what an element is
//! placed by, and what it tries when it does not fit.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::top_level_arguments;
use crate::values::translate::placement::area::position_area as area_of;
use crate::values::translate::{single, AUTO};
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";
const NORMAL: &str = "normal";
const ALL: &str = "all";
const ALWAYS: &str = "always";
const NAME_PREFIX: &str = "--";

/// What a flip swaps: the two sides of an axis, or the axes themselves.
const FLIPS: [(&str, &str); 5] = [
    ("flip-block", "y"),
    ("flip-inline", "x"),
    ("flip-start", "start"),
    ("flip-x", "x"),
    ("flip-y", "y"),
];

const ORDERS: [(&str, &str); 4] = [
    ("most-width", "width"),
    ("most-inline-size", "width"),
    ("most-height", "height"),
    ("most-block-size", "height"),
];

/// The conditions of `position-visibility`, and the names they had before.
const CONDITIONS: [(&str, &str); 5] = [
    ("anchor-valid", "anchor-valid"),
    ("anchors-valid", "anchor-valid"),
    ("anchor-visible", "anchor-visible"),
    ("anchors-visible", "anchor-visible"),
    ("no-overflow", "no-overflow"),
];

/// The keys of one entry of `position-try-fallbacks`, which the cascade completes: the rule's name
/// becomes what the rule sets.
pub(crate) const TRY_RULE: &str = "rule";
pub(crate) const TRY_STYLE: &str = "style";
const TRY_FLIPS: &str = "flips";
const TRY_AREA: &str = "area";

fn is_name(word: &str) -> bool {
    word.len() > NAME_PREFIX.len() && word.starts_with(NAME_PREFIX)
}

fn meaning(words: &[(&str, &'static str)], word: &str) -> Option<&'static str> {
    words
        .iter()
        .find(|(name, _)| *name == word)
        .map(|(_, meaning)| *meaning)
}

fn names(value: &str) -> Result<WireValue, String> {
    let found = top_level_arguments(value);
    if found.iter().all(|name| is_name(name)) {
        let found = found.into_iter().map(str::to_owned).collect();
        return Ok(WireValue::List(found));
    }

    Err(format!(
        "\"{value}\" is not a list of names that start with two dashes, such as --tip"
    ))
}

/// `anchor-name`: what others are placed by this element as.
pub(crate) fn anchor_name(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(NONE) {
        return single(wire::ANCHOR_NAME, WireValue::Null);
    }

    single(wire::ANCHOR_NAME, names(value)?)
}

/// `anchor-scope`: the names only elements inside this one find.
pub(crate) fn anchor_scope(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    match lower.as_str() {
        NONE => single(wire::ANCHOR_SCOPE, WireValue::Null),
        ALL => single(wire::ANCHOR_SCOPE, WireValue::Text(lower)),
        _ => single(wire::ANCHOR_SCOPE, names(value)?),
    }
}

/// `position-anchor`: what an element is placed by when it does not name one.
pub(crate) fn position_anchor(value: &str) -> Translation {
    let text = js_trim(value);
    let lower = text.to_lowercase();
    let is_word = lower == AUTO || lower == NONE;
    let is_normal = lower == NORMAL;
    let written = if is_normal {
        WireValue::Null
    } else if is_word {
        WireValue::Text(lower)
    } else if is_name(text) {
        WireValue::Text(text.to_owned())
    } else {
        return Err(format!(
            "\"{value}\" is not supported (supported: normal, none, auto, or the anchor-name of an element, such as --tip)"
        ));
    };
    single(wire::POSITION_ANCHOR, written)
}

/// `position-area`: which cells around the anchor the element goes into.
pub(crate) fn position_area(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(NONE) {
        return single(wire::POSITION_AREA, WireValue::Null);
    }

    let area = area_of(value).ok_or_else(|| {
        format!("\"{value}\" is not a side of the anchor, such as \"bottom\", \"top left\" or \"bottom span-right\"")
    })?;
    single(wire::POSITION_AREA, area)
}

// `--below flip-block`: a rule, some flips or both; or an area alone
fn fallback(entry: &str) -> Option<WireValue> {
    let mut object = JsObject::new();
    if let Some(area) = area_of(entry) {
        object.insert(TRY_AREA, area);
        return Some(WireValue::Object(object));
    }

    let mut flips = Vec::new();
    for word in split_value(entry) {
        if is_name(&word) {
            let is_second = object.get(TRY_RULE).is_some();
            if is_second {
                return None;
            }

            object.insert(TRY_RULE, WireValue::Text(word));
            continue;
        }

        flips.push(meaning(&FLIPS, &word.to_lowercase())?.to_owned());
    }

    let is_empty = flips.is_empty() && object.is_empty();
    if is_empty {
        return None;
    }

    if !flips.is_empty() {
        object.insert(TRY_FLIPS, WireValue::List(flips));
    }

    Some(WireValue::Object(object))
}

/// `position-try-fallbacks`: what an element that does not fit tries instead, in turn.
pub(crate) fn position_try_fallbacks(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(NONE) {
        return single(wire::POSITION_TRY, WireValue::Null);
    }

    let entries = top_level_arguments(value)
        .into_iter()
        .map(|entry| {
            fallback(entry).ok_or_else(|| {
                format!("\"{entry}\" is not supported (supported: flip-block, flip-inline, flip-start, flip-x, flip-y, the --name of a @position-try rule, or a position-area)")
            })
        })
        .collect::<Result<Vec<_>, _>>()?;
    single(wire::POSITION_TRY, WireValue::Array(entries))
}

/// `position-try-order`: whether the fallbacks with the most room go first.
pub(crate) fn position_try_order(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_normal = lower == NORMAL;
    if is_normal {
        return single(wire::POSITION_TRY_ORDER, WireValue::Null);
    }

    let order = meaning(&ORDERS, &lower).ok_or_else(|| {
        format!("\"{value}\" is not supported (supported: normal, most-width, most-height, most-block-size, most-inline-size)")
    })?;
    single(wire::POSITION_TRY_ORDER, WireValue::Text(order.to_owned()))
}

/// `position-try`: the order, when there is one, then the fallbacks.
pub(crate) fn position_try(value: &str) -> Translation {
    let text = js_trim(value);
    let (first, rest) = text.split_once(' ').unwrap_or((text, ""));
    let order = position_try_order(first).ok().filter(|_| !rest.is_empty());
    let Some(mut object) = order else {
        let mut object = position_try_order(NORMAL)?;
        object.assign(&position_try_fallbacks(text)?);
        return Ok(object);
    };

    object.assign(&position_try_fallbacks(rest)?);
    Ok(object)
}

/// `position-visibility`: when a positioned element hides.
pub(crate) fn position_visibility(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_always = lower == ALWAYS;
    if is_always {
        return single(wire::POSITION_VISIBILITY, WireValue::List(vec![lower]));
    }

    let words = split_value(&lower);
    let conditions: Option<Vec<String>> = words
        .iter()
        .map(|word| meaning(&CONDITIONS, word).map(str::to_owned))
        .collect();
    let conditions = conditions.filter(|found| !found.is_empty()).ok_or_else(|| {
        format!("\"{value}\" is not supported (supported: always, or any of anchor-valid, anchor-visible, no-overflow)")
    })?;
    single(wire::POSITION_VISIBILITY, WireValue::List(conditions))
}
