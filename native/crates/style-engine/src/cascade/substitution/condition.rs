//! `if(style(--a: b): x; media(...): y; else: z)`: the value of the first condition that holds.

use crate::cascade::substitution::Substitution;
use crate::javascript::number::js_trim;
use crate::media::{parse_if_condition, Asked, StyleSource};
use crate::syntax::{marks, split_top};

const ELSE: &str = "else";

// `<condition>: <value>`, split at the first colon outside parentheses.
fn branch(text: &str) -> Option<(&str, &str)> {
    let colon = marks(text).find(|mark| mark.depth == 0 && mark.byte == b':')?;
    let condition = js_trim(text.get(..colon.index)?);
    Some((condition, js_trim(text.get(colon.index + 1..)?)))
}

impl Substitution<'_> {
    fn holds(&self, condition: &str, depth: usize) -> Option<bool> {
        if condition.eq_ignore_ascii_case(ELSE) {
            return Some(true);
        }

        let query = parse_if_condition(condition).ok()?;
        let custom = |name: &str| self.custom_value(name, depth);
        let style = StyleSource {
            custom: &custom,
            wire: None,
            units: self.units,
            is_dark: self.environment.is_dark,
        };
        let asked = Asked {
            units: Some(self.units),
            style: Some(&style),
            ..Asked::of_environment(self.environment)
        };
        Some(query.holds(&asked, &mut Vec::new()))
    }

    /// The chosen value, empty when no condition holds; `None` when one cannot be read.
    pub(super) fn chosen(&self, inside: &str, depth: usize) -> Option<String> {
        for part in split_top(inside, b';') {
            if part.is_empty() {
                continue;
            }

            let (condition, value) = branch(part)?;
            if self.holds(condition, depth)? {
                return self.owned(value, depth);
            }
        }

        Some(String::new())
    }
}
