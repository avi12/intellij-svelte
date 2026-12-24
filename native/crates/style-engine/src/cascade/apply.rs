//! Writes the winning declarations into an element's wire style, and its parts'.

use std::borrow::Cow;
use std::collections::HashMap;

use crate::cascade::logical::turned;
use crate::cascade::matching::{Match, Source};
use crate::cascade::substitution::Substitution;
use crate::cascade::surroundings::Surroundings;
use crate::cascade::variables::{resolve_value, translate_in_range};
use crate::cascade::wide::{overruled_by, Heritage};
use crate::cascade::{substitution_of, Input};
use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::selectors::parts::{shows_text, Part};
use crate::stylesheet::Registered;
use crate::values::generated::is_picture;
use crate::values::keys::wire::CONTENT;
use crate::values::motion::movable::is_timing_key;
use crate::values::properties::is_engine_key;
use crate::values::properties::table::cascade::ALL;
use crate::values::properties::wide::WideKeyword;
use crate::values::units::{FontUnits, Units};
use crate::values::{limit_of, property_of, translate_below, unsupported_reason, Property};

pub(crate) const CUSTOM_PREFIX: &str = "--";

/// What every declaration of one element is applied with.
pub(crate) struct Application<'a> {
    pub(crate) tag: &'a str,
    /// What the element is styled from.
    pub(crate) input: Input<'a>,
    pub(crate) surroundings: Surroundings<'a>,
    /// The text color `currentcolor` stands for; in `color` itself it is the inherited one.
    pub(crate) current_color: Option<String>,
    /// Whether its text runs from right to left, so what a logical property names is on the other side.
    pub(crate) is_right_to_left: bool,
    pub(crate) units: Units,
    /// The parent's font size, what `em` in `font-size` and `font` reads.
    pub(crate) inherited_font_size: f64,
    /// The rest of the parent's font, what `lh` and `ch` read there and in `line-height`.
    pub(crate) inherited_font: FontUnits,
    pub(crate) custom: HashMap<String, String>,
    /// The custom properties an animation of the element sets, over what its rules say.
    pub(crate) animated: Option<&'a HashMap<String, String>>,
    /// The parent's custom properties, what `inherit` gives.
    pub(crate) custom_above: Option<&'a HashMap<String, String>>,
    /// `@property`, which says what a custom property may hold.
    pub(crate) registered: &'a HashMap<String, Registered>,
    pub(crate) problems: Vec<String>,
}

// Why the functions of a value give nothing on this element.
fn missing_reason(value: &str) -> &'static str {
    let has_only_variables = !["attr(", "env(", "if(", "inherit(", "--", "sibling-"]
        .iter()
        .any(|other| value.replace("var(--", "").contains(other));
    if has_only_variables {
        "uses a custom property that is not set"
    } else {
        "asks for a custom property, an attribute or a function that is not there, or for one of another type"
    }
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
        let is_read = keys
            .iter()
            .any(|key| allowed.contains(key) || is_timing_key(key));
        return (!is_read).then(|| {
            let shown: Vec<&str> = allowed
                .iter()
                .copied()
                .filter(|key| !is_engine_key(key))
                .collect();
            format!("this part reads only {}", shown.join(", "))
        });
    }

    let is_generated_only = keys.first() == Some(&CONTENT);
    if is_generated_only {
        return Some("content applies only to ::before and ::after (a picture alone takes the place of the text of a label, a link, a button, a check box or a radio)".to_owned());
    }

    let tags = applies_to.filter(|tags| !tags.contains(&tag))?;
    Some(format!(
        "<{tag}> does not read it (it applies to {})",
        tag_list(tags)
    ))
}

/// One box's declarations, weakest first, and what the box starts from.
pub(crate) struct Run<'r, 'm> {
    pub(crate) own: Vec<&'r Match<'m>>,
    /// The part they style, `None` for the element itself.
    pub(crate) part: Option<Part>,
    pub(crate) heritage: Heritage<'r>,
}

/// What a declaration writes.
enum Written {
    Keys(JsObject),
    Wide(WideKeyword),
}

impl Application<'_> {
    /// Sets a custom property. One whose value its `@property` syntax does not allow is unset.
    pub(crate) fn set_custom(&mut self, run: &Run<'_, '_>, i_found: usize) {
        let Some(found) = run.own.get(i_found) else {
            return;
        };

        let (property, value) = (&found.declaration.property, &found.declaration.value);
        if let Some(keyword) = WideKeyword::of_value(value) {
            self.set_custom_wide(run, i_found, keyword);
            return;
        }

        let refused = self.registered.get(property).filter(|registered| {
            let context = self.surroundings.context(property, &self.units, None);
            let substitution = Substitution {
                custom: &self.custom,
                ..substitution_of(&self.input, &self.units)
            };
            substitution
                .expanded(value)
                .and_then(|expanded| resolve_value(&expanded, &self.custom, &context))
                .is_some_and(|resolved| !registered.allows(&resolved))
        });
        let Some(registered) = refused else {
            self.custom.insert(property.clone(), value.clone());
            return;
        };

        self.problems.push(format!(
            "{} {{ {property}: {value} }} does nothing: @property {property} takes \"{}\"",
            found.source.written(),
            registered.syntax
        ));
        self.set_custom_wide(run, i_found, WideKeyword::Unset);
    }

    // Why a declaration that was read does nothing here all the same; `all` is never named.
    fn ignored_on(
        &self,
        (property, value): (&str, &str),
        definition: &Property,
        part: Option<Part>,
    ) -> Option<String> {
        let is_everything = property == ALL;
        if is_everything {
            return None;
        }

        let is_own_content = property == CONTENT && part.is_none() && shows_text(self.tag);
        let is_replacing = is_own_content && is_picture(value);
        if is_replacing {
            return None;
        }

        ignored_reason(definition.keys, definition.applies_to, self.tag, part).or_else(|| {
            limit_of(property, self.tag)
                .or_else(|| limit_of(&format!("{property}: {value}"), self.tag))
                .map(|reason| format!("<{}> cannot: {reason}", self.tag))
        })
    }

    /// Applies one declaration of a run.
    pub(crate) fn apply_one(&mut self, run: &Run<'_, '_>, i_found: usize, wire: &mut JsObject) {
        let Some(found) = run.own.get(i_found) else {
            return;
        };

        let property = found.declaration.property.as_str();
        let value = found.declaration.value.as_str();
        if property.starts_with(CUSTOM_PREFIX) {
            if run.part.is_none() {
                self.set_custom(run, i_found);
            }

            return;
        }

        let units = self.units_for(property);
        let written = || format!("{} {{ {property}: {value} }}", found.source.written());
        let color = self.color_for(property, run);
        let context = self
            .surroundings
            .on(run.part)
            .context(property, &units, color.as_deref());
        let substitution = Substitution {
            custom: &self.custom,
            ..substitution_of(&self.input, &units)
        };
        let expanded = substitution.expanded(value);
        let is_written_over = matches!(expanded, Some(Cow::Owned(_)));
        let expanded = expanded.unwrap_or_default().into_owned();
        let is_missing = expanded.is_empty() && !is_written_over;
        let resolved = (!is_missing)
            .then(|| resolve_value(&expanded, &self.custom, &context))
            .flatten();
        let Some(resolved) = resolved else {
            self.problems
                .push(format!("{} {}", written(), missing_reason(value)));
            // As on the web, the value before it is not found again: the property is unset.
            self.apply_wide(run, i_found, WideKeyword::Unset, wire);
            return;
        };

        // An `if()` of which no condition holds says nothing, and nothing is wrong with that.
        let is_silent = is_written_over && js_trim(&resolved).is_empty();
        if is_silent {
            self.apply_wide(run, i_found, WideKeyword::Unset, wire);
            return;
        }

        let translated = property_of(property).map(|definition| {
            let keyword =
                WideKeyword::of_value(&resolved).map(|keyword| Ok(Written::Wide(keyword)));
            let written = || {
                translate_below(property, &resolved, run.heritage.wire, units.font_size)
                    .unwrap_or_else(|| definition.translate(&resolved))
                    .or_else(|refused| {
                        let translate = |text: &str| definition.translate(text).ok();
                        translate_in_range(&expanded, &self.custom, &context, translate)
                            .ok_or(refused)
                    })
                    .map(Written::Keys)
            };
            (definition, keyword.unwrap_or_else(written))
        });
        let (definition, translation) = match translated {
            Some((definition, Ok(translation))) => (definition, translation),
            failed => {
                // A sheet's unsupported declaration is named once, when the sheet is read.
                let is_inline = matches!(found.source, Source::Inline(_));
                let is_worth_naming = is_inline || is_written_over;
                if is_worth_naming {
                    let reason = failed
                        .and_then(|(_, translation)| translation.err())
                        .unwrap_or_else(|| unsupported_reason(property));
                    self.problems.push(format!("{} {reason}", written()));
                }

                if is_written_over {
                    self.apply_wide(run, i_found, WideKeyword::Unset, wire);
                }

                return;
            }
        };

        if let Some(ignored) = self.ignored_on((property, &resolved), definition, run.part) {
            if !found.is_broad {
                self.problems
                    .push(format!("{} does nothing: {ignored}", written()));
            }

            return;
        }

        match translation {
            Written::Wide(keyword) => self.apply_wide(run, i_found, keyword, wire),
            Written::Keys(keys) => {
                let sides = overruled_by(property);
                wire.retain(|key, _| !sides.iter().any(|side| side.contains(&key)));
                let keys = if self.is_right_to_left {
                    turned(property, keys)
                } else {
                    keys
                };
                wire.assign(&keys);
            }
        }
    }

    /// Applies the declarations that style the element (`part` of `None`) or one of its parts, and
    /// returns its style.
    pub(crate) fn apply(
        &mut self,
        matches: &[Match<'_>],
        part: Option<Part>,
        heritage: Heritage<'_>,
    ) -> JsObject {
        let run = Run {
            own: matches.iter().filter(|found| found.part == part).collect(),
            part,
            heritage,
        };
        let element_units = self.units;
        let mut wire = heritage.start();
        self.rehearse_font(&run, &wire);
        self.rehearse_color(&run, &wire);
        self.rehearse_direction(&run, &wire);
        // As on the web, `var()` reads the element's own custom properties, wherever they are set.
        for is_custom_turn in [true, false] {
            for (i_found, found) in run.own.iter().enumerate() {
                let is_custom = found.declaration.property.starts_with(CUSTOM_PREFIX);
                let is_turn = is_custom == is_custom_turn;
                if is_turn {
                    self.apply_one(&run, i_found, &mut wire);
                }
            }

            if let Some(animated) = self.animated {
                self.custom.extend(animated.clone());
            }
        }

        if part.is_some() {
            self.units = element_units;
        }

        wire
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

            let taken = part.inherited_keys_on(self.tag);
            let heritage = Heritage {
                wire: Some(element),
                engine_keys: None,
                takes: Some(taken),
                keeps: &[],
            };
            let mut wire = self.apply(matches, Some(part), heritage);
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
