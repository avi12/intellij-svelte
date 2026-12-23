//! `@supports`: a declaration is supported when the engine can apply it, a `selector()` when it
//! can match it, an `at-rule()` when it reads it, and a font when an IDE can load it.

use crate::javascript::number::js_trim;
use crate::selectors::{read_selectors, SelectorContext};
use crate::syntax::{after_word, call_argument, is_identifier, parenthesized, string_text, words};
use crate::values::explain_declaration;

// The at-rules the engine reads, without their `@`.
const AT_RULES: [&str; 14] = [
    "charset",
    "container",
    "custom-media",
    "font-face",
    "function",
    "import",
    "keyframes",
    "layer",
    "media",
    "namespace",
    "property",
    "scope",
    "starting-style",
    "supports",
];
// What `java.awt.Font` loads. The web's other formats are compressed forms of these.
const FONT_FORMATS: [&str; 3] = ["truetype", "opentype", "collection"];

fn declaration_holds(inner: &str) -> bool {
    let Some((property, value)) = inner.split_once(':') else {
        return supports(inner);
    };
    let property = js_trim(property);
    if !is_identifier(property) {
        return supports(inner);
    }

    let lower = property.to_lowercase();
    !js_trim(value).is_empty() && explain_declaration(&lower, js_trim(value)).is_none()
}

fn selector_holds(selector: &str) -> bool {
    read_selectors(selector, &SelectorContext::default())
        .is_ok_and(|found| found.notes.is_empty() && !found.selectors.is_empty())
}

fn at_rule_holds(name: &str) -> bool {
    js_trim(name)
        .strip_prefix('@')
        .is_some_and(|name| AT_RULES.contains(&name.to_ascii_lowercase().as_str()))
}

fn font_format_holds(format: &str) -> bool {
    let name = string_text(format).map_or_else(|| format.to_owned(), Into::into);
    FONT_FORMATS.contains(&name.to_ascii_lowercase().as_str())
}

fn term_holds(term: &str) -> bool {
    if let Some(selector) = call_argument(term, "selector") {
        return selector_holds(selector);
    }

    if let Some(name) = call_argument(term, "at-rule") {
        return at_rule_holds(name);
    }

    if let Some(format) = call_argument(term, "font-format") {
        return font_format_holds(js_trim(format));
    }

    // `font-tech()`, `named-feature()` and anything else name what an IDE does not have.
    parenthesized(term).is_some_and(declaration_holds)
}

/// Whether an `@supports` condition holds for this engine.
pub(crate) fn supports(condition: &str) -> bool {
    let condition = js_trim(condition);
    if let Some(rest) = after_word(condition, "not") {
        return !supports(rest);
    }

    let parts = words(condition);
    let has_word = |wanted: &str| parts.iter().any(|part| part.eq_ignore_ascii_case(wanted));
    let is_word = |part: &str| {
        ["and", "or"]
            .iter()
            .any(|word| part.eq_ignore_ascii_case(word))
    };
    let is_mixed = has_word("and") && has_word("or");
    let mut terms = parts.iter().filter(|part| !is_word(part));
    if is_mixed {
        return false;
    }

    if has_word("or") {
        terms.any(|term| term_holds(term))
    } else {
        terms.all(|term| term_holds(term)) && !parts.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use crate::stylesheet::supports::supports;

    #[test]
    fn asks_the_engine() {
        for condition in [
            "(gap: 1em)",
            "(--anything: 1)",
            "(color: inherit)",
            "not (float: footnote)",
            "(gap: 1px) and (color: red)",
            "(float: footnote) or (gap: 1px)",
            "((gap: 1px) or (x: y)) and selector(.a > .b)",
            "(not (x: y))",
            "selector(:is(.a, .b) + .c)",
            "at-rule(@container) and at-rule( @Layer )",
            "font-format(opentype) or font-format('truetype')",
            "not font-tech(color-COLRv1)",
        ] {
            assert!(supports(condition), "{condition}");
        }

        for condition in [
            "",
            "(float: footnote)",
            "(gap: 1px) and (float: footnote)",
            "selector(:::)",
            "selector(:visited)",
            "font-format(woff2)",
            "at-rule(@page-margin)",
            "at-rule(media)",
            "named-feature(anything)",
            "(gap: 1px) and (color: red) or (gap: 2px)",
        ] {
            assert!(!supports(condition), "{condition}");
        }
    }
}
