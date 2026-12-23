//! Whether the platform calls an extension in a project that has no index: what the generated class says about it,
//! and what the point's own attribute for it says.

use std::borrow::Cow;

use serde::Deserialize;
use serde_json::Value;

use crate::extensions::plan::point::ResolvedPoint;
use crate::extensions::surface::Surface;
use crate::extensions::text::kotlin::HOST_EXTENSION;
use crate::extensions::text::ordered::OrderedMap;
use crate::javascript::value as javascript;

/// The method some base types answer the same question with.
const ANSWER: &str = "isDumbAware";
/// The attribute some points ask the same question with.
const ATTRIBUTE: &str = "dumbAware";

/// A capability of the project an extension can say it needs, so that the platform leaves it out where the project
/// does not have it. The names are those of `EXTENSION_NEEDS` in `src/extensions/needs.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum Need {
    /// The project's index.
    Index,
}

/// Whether the platform may call the generated class in a project that has no index.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Awareness {
    /// It may: the class is a `HostExtension`, as every extension of the host is.
    Marked,
    /// It leaves the class out: the extension needs an index, or answers `isDumbAware` itself.
    Unmarked,
}

impl Awareness {
    /// The interface that says so, which the class names beside its base type.
    pub(crate) fn marker(self) -> Option<&'static str> {
        match self {
            Self::Marked => Some(HOST_EXTENSION),
            Self::Unmarked => None,
        }
    }
}

/// Decides the marker of an extension: it has one unless its file says that it needs an index.
pub(crate) fn awareness_of(
    base_type: &str,
    surface: &Surface<'_>,
    implementation: &OrderedMap<Value>,
    needs: &[Need],
) -> Result<Awareness, String> {
    let answer = implementation.get(ANSWER);
    let is_index_needed = needs.contains(&Need::Index);
    let is_said_twice = is_index_needed && answer.is_some();
    if is_said_twice {
        return Err(format!(
            "needs and {ANSWER} both say whether it needs an index: give needs: [\"index\"] alone"
        ));
    }
    let is_always_called = is_index_needed && surface.is_dumb_aware;
    if is_always_called {
        return Err(format!(
            "needs: [\"index\"] cannot hold, as {base_type} is DumbAware and the IDE calls it without an index: leave needs out and have the methods do without one"
        ));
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
            "the attribute {ATTRIBUTE}: {given} contradicts the class: leave it out, the build writes it from needs"
        )),
        None if is_aware => {
            let mut agreeing = attributes.clone();
            agreeing.set(ATTRIBUTE.to_owned(), Value::Bool(true));
            Ok(Cow::Owned(agreeing))
        }
        _ => Ok(Cow::Borrowed(attributes)),
    }
}
