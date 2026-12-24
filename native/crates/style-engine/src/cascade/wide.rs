//! What the CSS-wide keywords write: a parent's value, the initial one, or what the declarations
//! below would have written without the layer or the rule that says so.

use crate::cascade::apply::{Application, Run};
use crate::cascade::matching::Match;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::{engine, wire};
use crate::values::motion::animation::ANIMATION_RESETS;
use crate::values::properties::table::cascade::ALL;
use crate::values::properties::table::text::overruled_in_text;
use crate::values::properties::wide::{initial_of, WideKeyword};
use crate::values::properties::{is_inherited_key, keys_read_by, Property};
use crate::values::{overruled_in_box, property_of};

const NOTHING: &[&str] = &[];

/// What a control does not take from the text around it, as every browser's own stylesheet has it: a
/// centered panel has no centered inputs, and a text area wraps in one whose labels do not.
const KEPT_BY_CONTROLS: &[(&[&str], &[&str])] = &[
    (
        &[
            "button",
            "combo-box",
            "text-field",
            "password-field",
            "number-field",
            "search-field",
        ],
        &[wire::TEXT_ALIGN, wire::TEXT_ALIGN_LAST],
    ),
    (
        &["text-area"],
        &[
            wire::TEXT_ALIGN,
            wire::TEXT_ALIGN_LAST,
            wire::WHITE_SPACE,
            wire::TEXT_WRAP_MODE,
        ],
    ),
];

/// The inherited keys a component keeps back from the style above it.
pub(crate) fn kept_by(tag: &str) -> &'static [&'static str] {
    KEPT_BY_CONTROLS
        .iter()
        .find(|(tags, _)| tags.contains(&tag))
        .map_or(NOTHING, |(_, keys)| keys)
}

/// What a box starts from before its own declarations: the style above it.
#[derive(Debug, Clone, Copy, Default)]
pub(crate) struct Heritage<'a> {
    /// The style object of its parent, or of the element a part is of.
    pub(crate) wire: Option<&'a JsObject>,
    /// The keys only the engine reads, of the same style.
    pub(crate) engine_keys: Option<&'a JsObject>,
    /// The keys it takes without being asked: `None` for all that inherit.
    pub(crate) takes: Option<&'static [&'static str]>,
    /// The keys it does not take unless asked.
    pub(crate) keeps: &'static [&'static str],
}

impl<'a> Heritage<'a> {
    /// What the box above has for a key.
    fn above(self, key: &str) -> Option<&'a WireValue> {
        let is_kept_back = engine::ALL.contains(&key);
        let source = if is_kept_back {
            self.engine_keys
        } else {
            self.wire
        };
        source?.get(key)
    }

    fn is_taking(self, key: &str) -> bool {
        is_inherited_key(key)
            && !self.keeps.contains(&key)
            && self.takes.is_none_or(|taken| taken.contains(&key))
    }

    /// The style before any declaration.
    pub(crate) fn start(self) -> JsObject {
        let mut wire = JsObject::new();
        let above = [self.wire, self.engine_keys].into_iter().flatten();
        for (key, value) in above.flat_map(JsObject::iter) {
            if self.is_taking(key) {
                wire.insert(key.clone(), value.clone());
            }
        }

        wire
    }

    // The value of one key before any declaration.
    fn start_of(self, key: &str) -> Option<&'a WireValue> {
        self.above(key).filter(|_| self.is_taking(key))
    }
}

/// The keys a shorthand puts back without writing them: the single sides under a declaration of all
/// four, the parts of an animation `animation` cannot name.
pub(crate) fn overruled_by(property: &str) -> [&'static [&'static str]; 2] {
    match property {
        "animation" => [ANIMATION_RESETS, NOTHING],
        _ => overruled_in_text(property)
            .map_or_else(|| overruled_in_box(property), |resets| [resets, NOTHING]),
    }
}

fn set(wire: &mut JsObject, key: &'static str, value: Option<&WireValue>) {
    match value {
        Some(value) => wire.insert(key, value.clone()),
        None => {
            wire.remove(key);
        }
    }
}

// Whether a declaration still counts when another one says the layer or the rule does not.
fn is_below(found: &Match<'_>, asking: &Match<'_>, keyword: WideKeyword) -> bool {
    match keyword {
        WideKeyword::RevertRule => !found.is_of_rule(asking),
        _ => !found.is_of_layer(asking),
    }
}

impl Application<'_> {
    // Every key the property decides on this element or part.
    fn keys_of(
        &self,
        run: &Run<'_, '_>,
        property: &str,
        definition: &Property,
    ) -> Vec<&'static str> {
        let is_everything = property == ALL;
        if !is_everything {
            let sides = overruled_by(property).into_iter().flatten();
            return definition.keys.iter().chain(sides).copied().collect();
        }

        run.part.map_or_else(
            || keys_read_by(self.tag),
            |part| part.keys_on(self.tag).to_vec(),
        )
    }

    /// Writes a CSS-wide keyword. `i_found` is the declaration's place among those of the run.
    pub(crate) fn apply_wide(
        &mut self,
        run: &Run<'_, '_>,
        i_found: usize,
        keyword: WideKeyword,
        wire: &mut JsObject,
    ) {
        let Some(found) = run.own.get(i_found) else {
            return;
        };

        let property = found.declaration.property.as_str();
        let Some(definition) = property_of(property) else {
            return;
        };

        let keys = self.keys_of(run, property, definition);
        match keyword {
            WideKeyword::RevertLayer | WideKeyword::RevertRule => {
                let below = self.without(run, i_found, keyword, &keys);
                for key in keys {
                    set(wire, key, below.get(key));
                }
            }
            WideKeyword::Inherit => {
                for key in keys {
                    let above = run.heritage.above(key).or_else(|| initial_of(key));
                    set(wire, key, above);
                }
            }
            WideKeyword::Initial => {
                for key in keys {
                    set(wire, key, initial_of(key));
                }
            }
            WideKeyword::Unset => {
                for key in keys {
                    let is_inherited = is_inherited_key(key);
                    let value = if is_inherited {
                        run.heritage.above(key)
                    } else {
                        initial_of(key)
                    };
                    set(wire, key, value);
                }
            }
            WideKeyword::Revert => {
                for key in keys {
                    set(wire, key, run.heritage.start_of(key));
                }
            }
        }
    }

    // The keys as the declarations before `i_found` write them, without its layer or its rule.
    fn without(
        &mut self,
        run: &Run<'_, '_>,
        i_found: usize,
        keyword: WideKeyword,
        keys: &[&'static str],
    ) -> JsObject {
        let mut wire = JsObject::new();
        for key in keys {
            if let Some(value) = run.heritage.start_of(key) {
                wire.insert(*key, value.clone());
            }
        }

        let Some(asking) = run.own.get(i_found) else {
            return wire;
        };

        // What these declarations do wrong is named when they are applied themselves.
        let problems = self.problems.len();
        for (i_below, below) in run.own.iter().enumerate().take(i_found) {
            let property = below.declaration.property.as_str();
            let is_writing = property == ALL
                || property_of(property)
                    .is_some_and(|definition| definition.keys.iter().any(|key| keys.contains(key)));
            let is_counted = is_writing && is_below(below, asking, keyword);
            if is_counted {
                self.apply_one(run, i_below, &mut wire);
            }
        }

        self.problems.truncate(problems);
        wire
    }

    /// Gives a custom property what a CSS-wide keyword stands for.
    pub(crate) fn set_custom_wide(
        &mut self,
        run: &Run<'_, '_>,
        i_found: usize,
        keyword: WideKeyword,
    ) {
        let Some(asking) = run.own.get(i_found) else {
            return;
        };

        let name = asking.declaration.property.as_str();
        let registered = self.registered.get(name);
        let is_inheriting = match keyword {
            WideKeyword::Initial => false,
            WideKeyword::Inherit => true,
            _ => registered.is_none_or(|registered| registered.is_inherited),
        };
        let above = self
            .custom_above
            .filter(|_| is_inheriting)
            .and_then(|custom| custom.get(name));
        let value = above
            .or_else(|| registered.and_then(|registered| registered.initial.as_ref()))
            .cloned();
        match value {
            Some(value) => {
                self.custom.insert(name.to_owned(), value);
            }
            None => {
                self.custom.remove(name);
            }
        }

        let is_rolling_back = matches!(keyword, WideKeyword::RevertLayer | WideKeyword::RevertRule);
        if !is_rolling_back {
            return;
        }

        let below = run
            .own
            .iter()
            .enumerate()
            .take(i_found)
            .rfind(|(_, below)| {
                below.declaration.property == name && is_below(below, asking, keyword)
            });
        if let Some((i_below, _)) = below {
            self.set_custom(run, i_below);
        }
    }
}
