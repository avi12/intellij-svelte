//! What the build warns about a stylesheet: what the parser skips, and each declaration the host
//! cannot use.

use crate::stylesheet::parse_stylesheet;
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

/// Everything wrong with a stylesheet, each message naming the file; a declaration's names the
/// selector and the property too. `scope` is the scope class of a component's `<style>`.
pub fn stylesheet_warnings(css: &str, file: &str, scope: Option<&str>) -> Vec<String> {
    let mut sheet = parse_stylesheet(css, file, scope);
    let declarations = sheet.rules.iter().flat_map(|rule| {
        rule.declarations.iter().filter_map(|found| {
            declaration_warning(file, &rule.selector_text, &found.property, &found.value)
        })
    });
    sheet.problems.extend(declarations);
    sheet.problems
}
