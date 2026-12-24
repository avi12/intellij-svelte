//! The functions written over before a value is read: `var()`, `inherit()`, `env()`, `attr()`,
//! `if()`, `sibling-index()`, `sibling-count()` and the `--functions` of `@function`.

mod attribute;
mod condition;
mod function;
mod reads;

use std::borrow::Cow;
use std::collections::HashMap;

use crate::environment::Environment;
use crate::javascript::number::js_trim;
use crate::model::tree::Tree;
use crate::stylesheet::{CustomFunction, Registered};
use crate::syntax::{closing, marks, split_top};
use crate::values::evaluate_value;
use crate::values::units::{resolve_units, Units};

pub(crate) use reads::{has_substitution, Reads};

const CUSTOM_PREFIX: &str = "--";
const NAMES: [&str; 7] = [
    "var",
    "inherit",
    "env",
    "attr",
    "if",
    "sibling-index",
    "sibling-count",
];
// A chain of variables and functions longer than this asks for itself.
const MOST_NESTED: usize = 32;
const NO_INSET: &str = "0px";
const NO_SCALE: &str = "1";

/// One call in a value: where it starts and ends, its name and what its parentheses hold.
pub(super) struct Call<'t> {
    start: usize,
    end: usize,
    name: &'t str,
    inside: &'t str,
}

fn is_name_byte(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_') || !byte.is_ascii()
}

/// The first call of a value that is written over, an outer one before those inside it.
pub(super) fn first_call(text: &str) -> Option<Call<'_>> {
    // Most values hold no call at all, and every custom property of every element is asked.
    if !text.contains('(') {
        return None;
    }

    marks(text)
        .filter(|mark| mark.byte == b'(')
        .find_map(|mark| {
            let before = text.get(..mark.index)?;
            let length = before
                .bytes()
                .rev()
                .take_while(|byte| is_name_byte(*byte))
                .count();
            let start = mark.index - length;
            let name = before.get(start..)?;
            let is_written_over = name.starts_with(CUSTOM_PREFIX)
                || NAMES.iter().any(|known| name.eq_ignore_ascii_case(known));
            if !is_written_over {
                return None;
            }

            let close = closing(text, mark.index)?;
            Some(Call {
                start,
                end: close + 1,
                name,
                inside: text.get(mark.index + 1..close)?,
            })
        })
}

/// The first argument, and the text after its comma: a fallback, which may hold commas.
fn with_fallback(inside: &str) -> (&str, Option<&str>) {
    let comma = marks(inside).find(|mark| mark.depth == 0 && mark.byte == b',');
    comma.map_or((js_trim(inside), None), |mark| {
        let first = inside.get(..mark.index).unwrap_or_default();
        let rest = inside.get(mark.index + 1..).unwrap_or_default();
        (js_trim(first), Some(js_trim(rest)))
    })
}

// `safe-area-inset-top 0 0`: an IDE window has no notch, no fold and no title bar to draw in, so
// what they would measure is nothing, or not there at all.
fn environment_variable(name: &str) -> Option<&'static str> {
    let lower = name.split_whitespace().next()?.to_ascii_lowercase();
    let is_inset = [
        "safe-area-inset-",
        "safe-area-max-inset-",
        "keyboard-inset-",
    ]
    .iter()
    .any(|prefix| lower.starts_with(prefix));
    let is_scale = lower == "preferred-text-scale";
    if is_scale {
        return Some(NO_SCALE);
    }

    is_inset.then_some(NO_INSET)
}

/// What the functions of an element's values read.
#[derive(Clone, Copy)]
pub(crate) struct Substitution<'a> {
    /// The custom properties in force; inside a `--function()`, its parameters over them.
    pub(crate) custom: &'a HashMap<String, String>,
    /// The parent's custom properties.
    pub(crate) custom_above: Option<&'a HashMap<String, String>>,
    pub(crate) registered: &'a HashMap<String, Registered>,
    pub(crate) functions: &'a HashMap<String, CustomFunction>,
    pub(crate) tree: &'a Tree,
    pub(crate) element: u32,
    pub(crate) environment: &'a Environment,
    pub(crate) units: &'a Units,
}

impl Substitution<'_> {
    /// The value with every such function written over, `None` when one has nothing to give: the
    /// declaration is then as if it said `unset`.
    pub(crate) fn expanded<'t>(&self, value: &'t str) -> Option<Cow<'t, str>> {
        self.expanded_at(value, 0)
    }

    fn expanded_at<'t>(&self, value: &'t str, depth: usize) -> Option<Cow<'t, str>> {
        let Some(mut call) = first_call(value) else {
            return Some(Cow::Borrowed(value));
        };

        let is_endless = depth > MOST_NESTED;
        if is_endless {
            return None;
        }

        let mut out = String::with_capacity(value.len());
        let mut rest = value;
        loop {
            out.push_str(rest.get(..call.start)?);
            out.push_str(&self.called(&call, depth + 1)?);
            rest = rest.get(call.end..)?;
            match first_call(rest) {
                Some(next) => call = next,
                None => break,
            }
        }

        out.push_str(rest);
        Some(Cow::Owned(out))
    }

    fn called(&self, call: &Call<'_>, depth: usize) -> Option<String> {
        if call.name.starts_with(CUSTOM_PREFIX) {
            return self.custom_function(call.name, call.inside, depth);
        }

        match call.name.to_ascii_lowercase().as_str() {
            "var" => {
                let (name, fallback) = with_fallback(call.inside);
                self.custom_value(name, depth)
                    .or_else(|| self.owned(fallback?, depth))
            }
            "inherit" => {
                let (name, fallback) = with_fallback(call.inside);
                self.custom_above
                    .and_then(|custom| custom.get(name))
                    .cloned()
                    .or_else(|| self.owned(fallback?, depth))
            }
            "env" => {
                let (name, fallback) = with_fallback(call.inside);
                environment_variable(name)
                    .map(str::to_owned)
                    .or_else(|| self.owned(fallback?, depth))
            }
            "attr" => self.attribute(call.inside, depth),
            "if" => self.chosen(call.inside, depth),
            "sibling-index" => {
                let siblings = self.tree.siblings(self.element);
                let before = siblings.iter().position(|id| *id == self.element);
                Some((before.unwrap_or(0) + 1).to_string())
            }
            _ => {
                let count = self.tree.siblings(self.element).len();
                Some(count.max(1).to_string())
            }
        }
    }

    fn owned(&self, value: &str, depth: usize) -> Option<String> {
        self.expanded_at(value, depth).map(Cow::into_owned)
    }

    /// A custom property's value, the functions in it written over.
    pub(super) fn custom_value(&self, name: &str, depth: usize) -> Option<String> {
        self.owned(self.custom.get(name)?, depth)
    }

    // The value as the element has it: its lengths in px, its functions worked out.
    fn worked_out(&self, value: &str) -> String {
        evaluate_value(&resolve_units(value, self.units), self.environment.is_dark)
    }

    /// The custom properties as the children inherit them: what each says is worked out on the
    /// element that says it, and one that has no value is not there.
    pub(crate) fn settled(&self) -> HashMap<String, String> {
        self.custom
            .iter()
            .filter_map(|(name, value)| {
                let written = self.expanded(value)?;
                let is_typed = self.registered.get(name).is_some_and(Registered::is_typed);
                let value = if is_typed {
                    self.worked_out(&written)
                } else {
                    written.into_owned()
                };
                Some((name.clone(), value))
            })
            .collect()
    }
}

/// The arguments of a call, each trimmed; none for empty parentheses.
fn arguments(inside: &str) -> Vec<&str> {
    let parts = split_top(inside, b',');
    let is_empty = parts.iter().all(|part| part.is_empty());
    if is_empty {
        Vec::new()
    } else {
        parts
    }
}
