//! The counters in scope while a tree is read from its first element to its last.

use std::collections::HashMap;

#[derive(Debug, Clone, Copy)]
struct Count {
    value: i64,
    // The parent of the element that made it: its scope is what follows inside that parent.
    scope: Option<u32>,
    is_reversed: bool,
}

/// Every counter by name, the innermost one last.
#[derive(Debug, Default)]
pub(super) struct Counts(HashMap<String, Vec<Count>>);

impl Counts {
    /// Makes a counter, in place of one an element beside this one made.
    pub(super) fn reset(&mut self, name: &str, scope: Option<u32>, value: i64, is_reversed: bool) {
        let nested = self.0.entry(name.to_owned()).or_default();
        let next = Count {
            value,
            scope,
            is_reversed,
        };
        match nested.last_mut().filter(|last| last.scope == scope) {
            Some(last) => *last = next,
            None => nested.push(next),
        }
    }

    // The innermost counter, made here when there is none.
    fn change(&mut self, name: &str, scope: Option<u32>, next: impl Fn(i64) -> i64) {
        let is_missing = self.0.get(name).is_none_or(Vec::is_empty);
        if is_missing {
            self.reset(name, scope, 0, false);
        }

        let last = self.0.get_mut(name).and_then(|nested| nested.last_mut());
        if let Some(last) = last {
            last.value = next(last.value);
        }
    }

    /// Adds to a counter.
    pub(super) fn increment(&mut self, name: &str, scope: Option<u32>, step: i64) {
        self.change(name, scope, |value| value.saturating_add(step));
    }

    /// Gives a counter a value.
    pub(super) fn set(&mut self, name: &str, scope: Option<u32>, value: i64) {
        self.change(name, scope, |_| value);
    }

    /// The innermost counter's value, 0 when there is none.
    pub(super) fn last(&self, name: &str) -> i64 {
        self.0
            .get(name)
            .and_then(|nested| nested.last())
            .map_or(0, |last| last.value)
    }

    /// The values of every counter of a name, the outermost first.
    pub(super) fn all(&self, name: &str) -> Vec<i64> {
        let nested = self.0.get(name).filter(|nested| !nested.is_empty());
        nested.map_or_else(
            || vec![0],
            |nested| nested.iter().map(|count| count.value).collect(),
        )
    }

    /// Whether the innermost counter runs down.
    pub(super) fn is_reversed(&self, name: &str) -> bool {
        self.0
            .get(name)
            .and_then(|nested| nested.last())
            .is_some_and(|last| last.is_reversed)
    }

    /// Forgets the counters made inside an element, once all of it is read.
    pub(super) fn leave(&mut self, id: u32) {
        for nested in self.0.values_mut() {
            while nested.last().is_some_and(|last| last.scope == Some(id)) {
                nested.pop();
            }
        }
    }
}
