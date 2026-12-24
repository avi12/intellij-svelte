//! What an element's winning declarations say of each style key, beside its value.

use std::collections::{HashMap, HashSet};

use crate::cascade::matching::Match;
use crate::cascade::variables::{variables_in, with_variables};
use crate::values::keys::wire;
use crate::values::motion::movable::{is_beyond_srgb, is_share_of};
use crate::values::property_of;

/// What each style key is made of.
#[derive(Debug, Default)]
pub(crate) struct Facts {
    reads: HashMap<&'static str, HashSet<String>>,
    beyond_srgb: HashSet<&'static str>,
    important: HashSet<&'static str>,
}

impl Facts {
    /// Reads the declarations, the winning one of a key last.
    pub(crate) fn new(matches: &[Match<'_>], custom: &HashMap<String, String>) -> Self {
        let mut facts = Self::default();
        for found in matches {
            let value = found.declaration.value.as_str();
            let asked: HashSet<String> = variables_in(value, custom)
                .into_iter()
                .map(str::to_owned)
                .collect();
            if found.part.is_some() {
                facts.reads.entry(wire::PARTS).or_default().extend(asked);
                continue;
            }

            let Some(definition) = property_of(&found.declaration.property) else {
                continue;
            };
            let is_beyond_srgb =
                with_variables(value, custom).is_some_and(|written| is_beyond_srgb(&written));
            for key in definition.keys {
                facts.reads.insert(key, asked.clone());
                if is_beyond_srgb {
                    facts.beyond_srgb.insert(key);
                } else {
                    facts.beyond_srgb.remove(key);
                }

                if found.declaration.is_important {
                    facts.important.insert(key);
                }
            }
        }

        facts
    }

    /// Whether a declaration of the element sets the key, so it does not take the one above.
    pub(crate) fn is_set(&self, key: &str) -> bool {
        self.reads.contains_key(key)
    }

    /// The keys whose value asks for one of several custom properties.
    pub(crate) fn keys_reading(&self, names: &[&str]) -> Vec<&'static str> {
        let mut keys: Vec<&'static str> = self
            .reads
            .iter()
            .filter(|(_, asked)| names.iter().any(|name| asked.contains(*name)))
            .map(|(key, _)| *key)
            .collect();
        keys.sort_unstable();
        keys
    }

    /// [`Facts::keys_reading`] one custom property, a size and its share as one.
    pub(crate) fn keys_moved_by(&self, name: &str) -> Vec<&'static str> {
        let all = self.keys_reading(&[name]);
        all.iter()
            .copied()
            .filter(|key| !is_share_of(key, &all))
            .collect()
    }

    /// The keys whose color was not written in sRGB.
    pub(crate) fn keys_beyond_srgb(&self) -> Vec<String> {
        let mut keys: Vec<String> = self
            .beyond_srgb
            .iter()
            .map(|key| (*key).to_owned())
            .collect();
        keys.sort_unstable();
        keys
    }

    /// Whether an `!important` declaration set the key, which no animation changes.
    pub(crate) fn is_important(&self, key: &str) -> bool {
        self.important.contains(key)
    }
}
