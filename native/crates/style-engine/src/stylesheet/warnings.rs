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
    let in_rules = sheet.rules.iter().flat_map(|rule| {
        let written = rule.selector_text.clone();
        rule.declarations
            .iter()
            .map(move |found| (written.clone(), found))
    });
    let in_keyframes = sheet.keyframes.iter().flat_map(|(name, frames)| {
        let written = format!("@keyframes {name}");
        let declarations = frames.iter().flat_map(|frame| &frame.declarations);
        declarations.map(move |found| (written.clone(), found))
    });
    for (written, found) in in_rules.chain(in_keyframes) {
        let problem = declaration_warning(file, &written, &found.property, &found.value);
        let Some(problem) = problem else {
            continue;
        };
        let is_vendor = found.property.starts_with('-');
        let is_tolerated = is_vendor || cannot_work(&found.property, &found.value);
        let known = if is_tolerated {
            &mut warnings
        } else {
            &mut errors
        };
        // A step for several offsets (`0%, 50%`) is read once for each
        if !known.contains(&problem) {
            known.push(problem);
        }
    }

    StylesheetProblems { warnings, errors }
}
