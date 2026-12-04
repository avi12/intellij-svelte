//! Writes the winning declarations into an element's wire style, and its parts'.

use std::collections::HashMap;

use crate::cascade::matching::{Match, Source};
use crate::cascade::variables::resolve_value;
use crate::javascript::object::{JsObject, WireValue};
use crate::selectors::parts::Part;
use crate::values::{property_of, unsupported_reason};

const CUSTOM_PREFIX: &str = "--";

/// What every declaration of one element is applied with.
pub(crate) struct Application<'a> {
    pub(crate) tag: &'a str,
    pub(crate) is_dark: bool,
    pub(crate) custom: HashMap<String, String>,
    pub(crate) problems: Vec<String>,
}

fn tag_list(tags: &[&str]) -> String {
    tags.iter()
        .map(|name| format!("<{name}>"))
        .collect::<Vec<_>>()
        .join(", ")
}

// Why a translated declaration still does nothing on this element or part.
fn ignored_reason(
    keys: &[&str],
    applies_to: Option<&[&str]>,
    tag: &str,
    part: Option<Part>,
) -> Option<String> {
    if let Some(part) = part {
        let allowed = part.keys();
        let is_read = keys.iter().any(|key| allowed.contains(key));
        return (!is_read).then(|| format!("this part reads only {}", allowed.join(", ")));
    }

    let tags = applies_to.filter(|tags| !tags.contains(&tag))?;
    Some(format!(
        "<{tag}> does not read it (it applies to {})",
        tag_list(tags)
    ))
}

impl Application<'_> {
    fn apply_one(&mut self, found: &Match<'_>, part: Option<Part>, wire: &mut JsObject) {
        let property = found.declaration.property.as_str();
        let value = found.declaration.value.as_str();
        if property.starts_with(CUSTOM_PREFIX) {
            if part.is_none() {
                self.custom.insert(property.to_owned(), value.to_owned());
            }

            return;
        }

        let written = || format!("{} {{ {property}: {value} }}", found.source.written());
        let Some(resolved) = resolve_value(value, &self.custom, self.is_dark) else {
            self.problems.push(format!(
                "{} uses a custom property that is not set",
                written()
            ));
            return;
        };

        let definition = property_of(property);
        let translated = definition.map(|definition| (definition, definition.translate(&resolved)));
        let (definition, translation) = match translated {
            Some((definition, Ok(translation))) => (definition, translation),
            failed => {
                // A sheet's unsupported declaration is named once, when the sheet is read.
                let is_inline = matches!(found.source, Source::Inline(_));
                let is_variable = resolved != value;
                let is_worth_naming = is_inline || is_variable;
                if is_worth_naming {
                    let reason = failed
                        .and_then(|(_, translation)| translation.err())
                        .unwrap_or_else(|| unsupported_reason(property));
                    self.problems.push(format!("{} {reason}", written()));
                }

                return;
            }
        };

        let ignored = ignored_reason(definition.keys, definition.applies_to, self.tag, part);
        let Some(ignored) = ignored else {
            wire.assign(&translation);
            return;
        };

        if !found.is_broad {
            self.problems
                .push(format!("{} does nothing: {ignored}", written()));
        }
    }

    /// Applies the declarations that style the element (`part` of `None`) or one of its parts.
    pub(crate) fn apply(&mut self, matches: &[Match<'_>], part: Option<Part>, wire: &mut JsObject) {
        for found in matches.iter().filter(|found| found.part == part) {
            self.apply_one(found, part, wire);
        }
    }

    /// The `parts` object: what the rules on pseudo-elements write.
    pub(crate) fn parts(&mut self, matches: &[Match<'_>]) -> JsObject {
        let mut named: Vec<Part> = Vec::new();
        for part in matches.iter().filter_map(|found| found.part) {
            if !named.contains(&part) {
                named.push(part);
            }
        }

        let mut parts = JsObject::new();
        for part in named {
            let tags = part.tags();
            if !tags.contains(&self.tag) {
                let source = matches
                    .iter()
                    .find(|found| found.part == Some(part) && !found.is_broad);
                if let Some(found) = source {
                    let (tag, name) = (self.tag, part.name());
                    self.problems.push(format!(
                        "{} does nothing: <{tag}> has no ::{name} (it is on {})",
                        found.source.written(),
                        tag_list(tags)
                    ));
                }

                continue;
            }

            let mut wire = JsObject::new();
            self.apply(matches, Some(part), &mut wire);
            wire.retain(|_, value| *value != WireValue::Null);
            if !wire.is_empty() {
                parts.insert(part.name(), WireValue::Object(wire));
            }
        }

        parts
    }
}
