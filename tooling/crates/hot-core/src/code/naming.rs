//! The name a function or a class takes from the field or the variable it is written into, which it
//! loses when a call or a `return` hands it over instead.

use oxc::ast::ast::Expression;

/// What goes before and after a function or a class with no name so that it is called `name`.
pub(crate) fn naming(name: &str) -> (String, String) {
    let key = serde_json::Value::from(name);
    // The key is computed, as a plain `__proto__` is no property
    (format!("({{[{key}]:"), format!("}})[{key}]"))
}

/// What goes before and after `expression`, which is written into the field or the variable `name`,
/// so that it is called that wherever it moves. Nothing goes around what takes no name of its place.
#[must_use]
pub fn name_around(expression: &Expression<'_>, name: &str) -> (String, String) {
    if expression.is_anonymous_function_definition() {
        naming(name)
    } else {
        (String::new(), String::new())
    }
}
