//! `@supports`: a declaration is supported when the engine can apply it, a `selector()` when it
//! can match it; `font-tech()`, `font-format()` and anything else are not.

use crate::javascript::number::js_trim;
use crate::selectors::parse_selector_list;
use crate::values::explain_declaration;

const NOT: &str = "not";
const SELECTOR_CALL: &str = "selector(";

// The condition's parts joined at the top level by `and` or `or`, and which of the two it was.
fn joined(condition: &str) -> (Vec<&str>, bool) {
    let mut parts = Vec::new();
    let (mut depth, mut start, mut is_or) = (0_i32, 0, false);
    let bytes = condition.as_bytes();
    for (i_byte, byte) in bytes.iter().enumerate() {
        match byte {
            b'(' => depth += 1,
            b')' => depth -= 1,
            b' ' if depth == 0 => {
                let rest = condition
                    .get(i_byte + 1..)
                    .unwrap_or_default()
                    .to_lowercase();
                let word = ["and ", "or "]
                    .into_iter()
                    .find(|word| rest.starts_with(word));
                if let Some(word) = word {
                    parts.push(condition.get(start..i_byte).unwrap_or_default());
                    is_or = word.starts_with('o');
                    start = i_byte + 1 + word.len();
                }
            }
            _ => {}
        }
    }

    parts.push(condition.get(start..).unwrap_or_default());
    (parts, is_or)
}

fn declaration_holds(inner: &str) -> bool {
    let Some((property, value)) = inner.split_once(':') else {
        return supports(inner);
    };
    let property = js_trim(property).to_lowercase();
    let is_nested_condition = property.starts_with('(') || property.starts_with("not ");
    if is_nested_condition {
        return supports(inner);
    }

    !value.trim().is_empty() && explain_declaration(&property, js_trim(value)).is_none()
}

fn term_holds(term: &str) -> bool {
    let term = js_trim(term);
    let lower = term.to_lowercase();
    if let Some(inner) = lower
        .starts_with(SELECTOR_CALL)
        .then(|| term.get(SELECTOR_CALL.len()..term.len().saturating_sub(1)))
        .flatten()
    {
        return parse_selector_list(inner).is_ok();
    }

    let inner = term
        .strip_prefix('(')
        .and_then(|rest| rest.strip_suffix(')'));
    inner.is_some_and(declaration_holds)
}

/// Whether an `@supports` condition holds for this engine.
pub(crate) fn supports(condition: &str) -> bool {
    let condition = js_trim(condition);
    let lower = condition.to_lowercase();
    let negated = lower
        .strip_prefix(NOT)
        .filter(|rest| rest.starts_with([' ', '(']))
        .and_then(|_| condition.get(NOT.len()..));
    if let Some(rest) = negated {
        return !supports(rest);
    }

    let (parts, is_or) = joined(condition);
    if is_or {
        parts.into_iter().any(term_holds)
    } else {
        parts.into_iter().all(term_holds)
    }
}

#[cfg(test)]
mod tests {
    use crate::stylesheet::supports::supports;

    #[test]
    fn asks_the_engine() {
        assert!(supports("(gap: 1em)"));
        assert!(supports("(--anything: 1)"));
        assert!(!supports("(display: grid-lanes)"));
        assert!(!supports("(backdrop-filter: blur(2px))"));
        assert!(supports("not (backdrop-filter: blur(2px))"));
        assert!(supports("(gap: 1px) and (color: red)"));
        assert!(!supports("(gap: 1px) and (backdrop-filter: none)"));
        assert!(supports("(backdrop-filter: none) or (gap: 1px)"));
        assert!(supports("((gap: 1px) or (x: y)) and selector(.a > .b)"));
        assert!(!supports("selector(:::)"));
        assert!(!supports("font-tech(color-COLRv1)"));
    }
}
