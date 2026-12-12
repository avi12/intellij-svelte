//! Writes the winning declarations into an element's wire style, and its parts'.

use std::collections::HashMap;

use serde_json::Value;

use crate::cascade::matching::{Match, Source};
use crate::cascade::variables::resolve_value;
use crate::javascript::js_string;
use crate::javascript::object::{JsObject, WireValue};
use crate::selectors::parts::Part;
use crate::stylesheet::Registered;
use crate::values::keys::wire::{CONTENT, FONT_SIZE};
use crate::values::properties::is_inherited_key;
use crate::values::units::Units;
use crate::values::{expand_attribute, SIDE_COLORS, SIDE_WIDTHS};
use crate::values::{limit_of, property_of, unsupported_reason};

const CUSTOM_PREFIX: &str = "--";
// What `em` in every other declaration reads (an `em` in them is the parent's font size).
const FONT_SIZING: [&str; 2] = ["font-size", "font"];

/// What every declaration of one element is applied with.
pub(crate) struct Application<'a> {
    pub(crate) tag: &'a str,
    /// The element's attributes, what `attr()` reads.
    pub(crate) attributes: Option<&'a HashMap<String, Value>>,
    pub(crate) is_dark: bool,
    pub(crate) units: Units,
    /// The parent's font size, what `em` in `font-size` and `font` reads.
    pub(crate) inherited_font_size: f64,
    pub(crate) custom: HashMap<String, String>,
    /// `@property`, which says what a custom property may hold.
    pub(crate) registered: &'a HashMap<String, Registered>,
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
        let allowed = part.keys_on(tag);
        let is_read = keys.iter().any(|key| allowed.contains(key));
        return (!is_read).then(|| format!("this part reads only {}", allowed.join(", ")));
    }

    let is_generated_only = keys == [CONTENT];
    if is_generated_only {
        return Some("content applies only to ::before and ::after".to_owned());
    }

    let tags = applies_to.filter(|tags| !tags.contains(&tag))?;
    Some(format!(
        "<{tag}> does not read it (it applies to {})",
        tag_list(tags)
    ))
}

// A later `border`, `border-width` or `border-color` writes over what single sides said.
fn overrule_sides(property: &str, wire: &mut JsObject) {
    let (widths, colors) = match property {
        "border" => (true, true),
        "border-width" => (true, false),
        "border-color" => (false, true),
        _ => return,
    };
    wire.retain(|key, _| {
        let is_width = widths && SIDE_WIDTHS.contains(&key);
        let is_color = colors && SIDE_COLORS.contains(&key);
        !is_width && !is_color
    });
}

impl Application<'_> {
    // A value its `@property` syntax does not allow is dropped, so the one before stays.
    fn set_custom(&mut self, found: &Match<'_>, property: &str, value: &str) {
        let refused = self.registered.get(property).filter(|registered| {
            resolve_value(value, &self.custom, self.is_dark, &self.units)
                .is_some_and(|resolved| !registered.allows(&resolved))
        });
        let Some(registered) = refused else {
            self.custom.insert(property.to_owned(), value.to_owned());
            return;
        };

        self.problems.push(format!(
            "{} {{ {property}: {value} }} does nothing: @property {property} takes \"{}\"",
            found.source.written(),
            registered.syntax
        ));
    }

    fn apply_one(&mut self, found: &Match<'_>, part: Option<Part>, wire: &mut JsObject) {
        let property = found.declaration.property.as_str();
        let value = found.declaration.value.as_str();
        if property.starts_with(CUSTOM_PREFIX) {
            if part.is_none() {
                self.set_custom(found, property, value);
            }

            return;
        }

        let units = if FONT_SIZING.contains(&property) {
            Units {
                font_size: self.inherited_font_size,
                ..self.units
            }
        } else {
            self.units
        };
        let written = || format!("{} {{ {property}: {value} }}", found.source.written());
        let Some(resolved) = resolve_value(value, &self.custom, self.is_dark, &units) else {
            self.problems.push(format!(
                "{} uses a custom property that is not set",
                written()
            ));
            return;
        };

        let is_content = property == CONTENT;
        let resolved = if is_content {
            expand_attribute(&resolved, |name| {
                self.attributes?.get(name).and_then(js_string)
            })
        } else {
            resolved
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

        let ignored = ignored_reason(definition.keys, definition.applies_to, self.tag, part)
            .or_else(|| {
                limit_of(property, self.tag)
                    .map(|reason| format!("<{}> cannot: {reason}", self.tag))
            });
        let Some(ignored) = ignored else {
            overrule_sides(property, wire);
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
        let own = || matches.iter().filter(move |found| found.part == part);
        let element_units = self.units;
        let sizes_font =
            own().any(|found| FONT_SIZING.contains(&found.declaration.property.as_str()));
        if sizes_font {
            // A dry run finds the font size `em` reads; its problems are named by the real one.
            let (custom, problems) = (self.custom.clone(), self.problems.len());
            let mut scratch = wire.clone();
            for found in own() {
                self.apply_one(found, part, &mut scratch);
            }

            if let Some(WireValue::Number(size)) = scratch.get(FONT_SIZE) {
                self.units.font_size = *size;
            }

            self.custom = custom;
            self.problems.truncate(problems);
        }

        // As on the web, `var()` reads the element's own custom properties, wherever they are set.
        let is_custom = |found: &&Match<'_>| found.declaration.property.starts_with(CUSTOM_PREFIX);
        for found in own().filter(is_custom) {
            self.apply_one(found, part, wire);
        }

        for found in own().filter(|found| !is_custom(found)) {
            self.apply_one(found, part, wire);
        }

        if part.is_some() {
            self.units = element_units;
        }
    }

    /// The `parts` object: what the rules on pseudo-elements write. A generated one starts from
    /// what it inherits from the `element`.
    pub(crate) fn parts(&mut self, matches: &[Match<'_>], element: &JsObject) -> JsObject {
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
            if part.is_generated() {
                for (key, value) in element.iter() {
                    let is_taken = part
                        .keys_on(self.tag)
                        .iter()
                        .any(|read| *read == key.as_ref());
                    let is_key = is_inherited_key(key) && is_taken;
                    if is_key {
                        wire.insert(key.to_string(), value.clone());
                    }
                }
            }

            self.apply(matches, Some(part), &mut wire);
            wire.retain(|_, value| *value != WireValue::Null);
            // Without `content` there is no box at all, as on the web.
            let is_absent = part.is_generated() && wire.get(CONTENT).is_none();
            let is_wire = !wire.is_empty() && !is_absent;
            if is_wire {
                parts.insert(part.name(), WireValue::Object(wire));
            }
        }

        parts
    }
}
