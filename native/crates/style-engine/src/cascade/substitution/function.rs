//! `--name(...)`: what an `@function` makes of its arguments.

use std::collections::HashMap;

use crate::cascade::substitution::{arguments, Substitution};
use crate::media::Asked;
use crate::stylesheet::{is_of_syntax, FunctionStep};
use crate::syntax::unbraced;

const RESULT: &str = "result";

impl Substitution<'_> {
    // The value as the type says, `None` when it is not of it. A value of any type is as written.
    fn typed_as(&self, syntax: Option<&str>, value: String) -> Option<String> {
        let Some(syntax) = syntax else {
            return Some(value);
        };

        let found = self.worked_out(&value);
        is_of_syntax(syntax, &found).then_some(found)
    }

    /// What a call of a custom function gives, `None` when there is no such function, an argument is
    /// missing or of another type, or it has no result.
    pub(super) fn custom_function(&self, name: &str, inside: &str, depth: usize) -> Option<String> {
        let function = self.functions.get(name)?;
        let given = arguments(inside);
        let is_overfull = given.len() > function.parameters.len();
        if is_overfull {
            return None;
        }

        let mut locals: HashMap<String, String> = self.custom.clone();
        for (i_parameter, parameter) in function.parameters.iter().enumerate() {
            let syntax = parameter.syntax.as_deref();
            // An argument is worked out where the function is called.
            let argument = given
                .get(i_parameter)
                .and_then(|argument| self.owned(unbraced(argument), depth))
                .and_then(|value| self.typed_as(syntax, value));
            let inner = Substitution {
                custom: &locals,
                ..*self
            };
            let value = argument.or_else(|| {
                let default = inner.owned(parameter.default.as_deref()?, depth)?;
                inner.typed_as(syntax, default)
            });
            match value {
                Some(value) => locals.insert(parameter.name.clone(), value),
                None => locals.remove(&parameter.name),
            };
        }

        let asked = Asked {
            units: Some(self.units),
            ..Asked::of_environment(self.environment)
        };
        let mut result = None;
        for FunctionStep { media, name, value } in &function.steps {
            let is_active = media
                .iter()
                .all(|query| query.holds(&asked, &mut Vec::new()));
            if !is_active {
                continue;
            }

            let is_result = name == RESULT;
            if is_result {
                result = Some(value.as_str());
            } else {
                locals.insert(name.clone(), value.clone());
            }
        }

        let inner = Substitution {
            custom: &locals,
            ..*self
        };
        let value = inner.owned(result?, depth)?;
        inner.typed_as(function.returns.as_deref(), value)
    }
}
