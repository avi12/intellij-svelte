//! `contain`, `content-visibility` and the sizes that stand in for a content that is not asked.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::length;
use crate::values::translate::{keyword, single};
use crate::values::value::split_value;
use crate::values::Translation;

const NONE: &str = "none";
const AUTO: &str = "auto";
const SIZE: &str = "size";
const INLINE_SIZE: &str = "inline-size";
/// What Swing does for every panel: a panel lays out and paints by itself.
const ALWAYS: [&str; 3] = ["layout", "style", "paint"];
const VISIBILITIES: &[&str] = &["visible", AUTO, "hidden"];
const FIELD_SIZINGS: &[&str] = &["fixed", "content"];
const AXES: usize = 2;

/// `contain`: the part of it that shows is whether the content's size counts.
pub(crate) fn contain(value: &str) -> Translation {
    let words = split_value(&value.to_lowercase());
    let words: Vec<&str> = words.iter().map(String::as_str).collect();
    let sized = match words.as_slice() {
        [NONE | "content"] => None,
        ["strict"] => Some(SIZE),
        [] => return Err("no containment was given".to_owned()),
        several => {
            let is_known = several
                .iter()
                .all(|word| ALWAYS.contains(word) || matches!(*word, SIZE | INLINE_SIZE));
            let is_repeated = several
                .iter()
                .enumerate()
                .any(|(i_word, word)| several.iter().skip(i_word + 1).any(|other| other == word));
            let is_both = several.contains(&SIZE) && several.contains(&INLINE_SIZE);
            let is_usable = is_known && !is_repeated && !is_both;
            if !is_usable {
                return Err(format!(
                    "\"{value}\" is not supported (supported: none, strict, content, or some of size, inline-size, layout, style, paint)"
                ));
            }

            several
                .iter()
                .copied()
                .find(|word| matches!(*word, SIZE | INLINE_SIZE))
        }
    };
    let sent = sized.map_or(WireValue::Null, |word| WireValue::Text(word.to_owned()));
    single(wire::CONTAIN, sent)
}

/// `content-visibility`: `hidden` lays the content out as if there were none.
pub(crate) fn content_visibility(value: &str) -> Translation {
    keyword(VISIBILITIES, wire::CONTENT_VISIBILITY, value)
}

/// `field-sizing`: whether an input is as large as what is typed in it.
pub(crate) fn field_sizing(value: &str) -> Translation {
    keyword(FIELD_SIZINGS, wire::FIELD_SIZING, value)
}

// `none`, a length, or `auto` before one: a panel in an IDE is always laid out, so the size it had
// is the size it has, and what stands in for it is the length.
fn stand_in(words: &[String]) -> Option<(WireValue, usize)> {
    let is_auto = words.first().is_some_and(|word| word == AUTO);
    let i_word = usize::from(is_auto);
    let word = words.get(i_word)?;
    let is_none = word == NONE;
    if is_none {
        return Some((WireValue::Null, i_word + 1));
    }

    let pixels = length(word).filter(|pixels| *pixels >= 0.0)?;
    Some((WireValue::Number(pixels), i_word + 1))
}

fn stand_ins(value: &str) -> Option<Vec<WireValue>> {
    let words = split_value(&js_trim(value).to_lowercase());
    let mut rest = words.as_slice();
    let mut found = Vec::new();
    while !rest.is_empty() {
        let (sent, count) = stand_in(rest)?;
        found.push(sent);
        rest = rest.get(count..)?;
    }

    (!found.is_empty()).then_some(found)
}

fn stand_in_refusal(value: &str) -> String {
    format!("\"{value}\" is not a length, \"none\", or \"auto\" before either")
}

fn intrinsic(key: &'static str, value: &str) -> Translation {
    let found = stand_ins(value).filter(|found| found.len() == 1);
    let sent = found
        .and_then(|found| found.first().cloned())
        .ok_or_else(|| stand_in_refusal(value))?;
    single(key, sent)
}

/// `contain-intrinsic-width`, and `contain-intrinsic-inline-size`.
pub(crate) fn intrinsic_width(value: &str) -> Translation {
    intrinsic(wire::CONTAIN_INTRINSIC_WIDTH, value)
}

/// `contain-intrinsic-height`, and `contain-intrinsic-block-size`.
pub(crate) fn intrinsic_height(value: &str) -> Translation {
    intrinsic(wire::CONTAIN_INTRINSIC_HEIGHT, value)
}

/// `contain-intrinsic-size`: the width, and the height when it is another.
pub(crate) fn intrinsic_size(value: &str) -> Translation {
    let found = stand_ins(value).filter(|found| found.len() <= AXES);
    let axes = found
        .as_ref()
        .and_then(|found| found.first().zip(found.last()));
    let Some((width, height)) = axes else {
        return Err(stand_in_refusal(value));
    };
    let mut object = JsObject::new();
    object.insert(wire::CONTAIN_INTRINSIC_WIDTH, width.clone());
    object.insert(wire::CONTAIN_INTRINSIC_HEIGHT, height.clone());
    Ok(object)
}
