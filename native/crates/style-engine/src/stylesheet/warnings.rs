//! What the build says about a stylesheet: what the parser skips, and each declaration the host
//! cannot use.

use crate::stylesheet::parse_stylesheet;
use crate::values::cannot_work;
use crate::values::explain_declaration;

/// The warning for a declaration the host does not understand: the file, the selector and the
/// property, then the reason. `None` when it may work.
pub fn declaration_warning(
    file: &str,
    selector: &str,
    property: &str,
    value: &str,
) -> Option<String> {
    let reason = explain_declaration(property, value)?;
    Some(format!(
        "{file}: {selector} {{ {property}: {value} }} {reason}"
    ))
}

/// What is wrong with a stylesheet, each message naming the file.
pub struct StylesheetProblems {
    /// What the parser skips (a selector, an `@`-rule), a vendor's own property, a fallback by
    /// nature, and what no value could make work here.
    pub warnings: Vec<String>,
    /// A declaration that would be dropped, naming the selector and the property: the build fails.
    pub errors: Vec<String>,
}

/// Reads a stylesheet for its problems. `scope` is the scope class of a component's `<style>`.
pub fn stylesheet_problems(css: &str, file: &str, scope: Option<&str>) -> StylesheetProblems {
    let sheet = parse_stylesheet(css, file, scope);
    let mut warnings = sheet.problems;
    let mut errors = Vec::new();
    for rule in &sheet.rules {
        for found in &rule.declarations {
            let problem =
                declaration_warning(file, &rule.selector_text, &found.property, &found.value);
            let Some(problem) = problem else {
                continue;
            };
            let is_vendor = found.property.starts_with('-');
            let is_tolerated = is_vendor || cannot_work(&found.property, &found.value);
            if is_tolerated {
                warnings.push(problem);
            } else {
                errors.push(problem);
            }
        }
    }
    StylesheetProblems { warnings, errors }
}
