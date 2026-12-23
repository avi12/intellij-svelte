//! Whether the platform calls an extension in a project that has no index: what the generated class says about it,
//! and what the point's own attribute for it says.

use std::borrow::Cow;

use serde_json::Value;

use crate::extensions::plan::point::ResolvedPoint;
use crate::extensions::surface::Surface;
use crate::extensions::text::ordered::OrderedMap;
use crate::javascript::value as javascript;

/// The method some base types answer the same question with.
const ANSWER: &str = "isDumbAware";
/// The attribute some points ask the same question with.
const ATTRIBUTE: &str = "dumbAware";

/// How a generated class says that the platform may call it in a project that has no index.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Awareness {
    /// The base type is marked, so the class is too and does not say it again.
    Inherited,
    /// The class names the marker itself.
    Marked,
    /// The class has no marker: the extension needs an index, or answers `isDumbAware` itself.
    Unmarked,
}

/// Decides the marker of an extension: it has one unless its file says that it needs an index.
pub(crate) fn awareness_of(
    base_type: &str,
    surface: &Surface<'_>,
    implementation: &OrderedMap<Value>,
    needs_index: Option<bool>,
) -> Result<Awareness, String> {
    let answer = implementation.get(ANSWER);
    let is_said_twice = needs_index.is_some() && answer.is_some();
    if is_said_twice {
        return Err(format!(
            "needsIndex and {ANSWER} both say whether it needs an index: give needsIndex alone"
        ));
    }
    let is_index_needed = needs_index == Some(true);
    if surface.is_dumb_aware {
        return if is_index_needed {
            Err(format!(
                "needsIndex: true cannot hold, as {base_type} is DumbAware and the IDE calls it without an index: leave needsIndex out and have the methods do without one"
            ))
        } else {
            Ok(Awareness::Inherited)
        };
    }
    let is_answered_otherwise = answer.is_some_and(|answer| answer != &Value::Bool(true));
    let is_unmarked = is_index_needed || is_answered_otherwise;
    if is_unmarked {
        return Ok(Awareness::Unmarked);
    }
    Ok(Awareness::Marked)
}

/// The attributes of the point's element, in which the point's own `dumbAware`, when it has one, says what the class
/// says; fails for a value that contradicts it.
pub(crate) fn agreeing_attributes<'a>(
    point: &ResolvedPoint<'_>,
    attributes: &'a OrderedMap<Value>,
    awareness: Awareness,
) -> Result<Cow<'a, OrderedMap<Value>>, String> {
    let is_asked = point
        .attributes
        .iter()
        .any(|attribute| attribute.name == ATTRIBUTE);
    if !is_asked {
        return Ok(Cow::Borrowed(attributes));
    }
    let is_aware = awareness != Awareness::Unmarked;
    match attributes.get(ATTRIBUTE).map(javascript::string) {
        Some(given) if given != is_aware.to_string() => Err(format!(
            "the attribute {ATTRIBUTE}: {given} contradicts the class: leave it out, the build writes it from needsIndex"
        )),
        None if is_aware => {
            let mut agreeing = attributes.clone();
            agreeing.set(ATTRIBUTE.to_owned(), Value::Bool(true));
            Ok(Cow::Owned(agreeing))
        }
        _ => Ok(Cow::Borrowed(attributes)),
    }
}
