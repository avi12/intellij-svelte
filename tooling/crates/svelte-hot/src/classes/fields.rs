//! Each field initializer runs under its own mark.

use hot_core::name_around;
use oxc::ast::ast::{ClassBody, ClassElement, PropertyDefinition, PropertyKey};
use oxc::span::{GetSpan, Span};

use crate::classes::rewrite::Rewrite;
use crate::classes::search::{expression_uses_super, is_inert};
use crate::classes::HELPER;

/// How a field is written to again, and the name its unit says it sets.
struct Target {
    access: String,
    name: Option<String>,
}

impl Target {
    /// The property `name`, written as `access`.
    fn named(access: String, name: impl Into<String>) -> Self {
        let name = Some(name.into());
        Self { access, name }
    }
}

/// What a computed name is held in while its field is made again.
const COMPUTED_KEY: &str = "$$key";

fn target_of(rewrite: &Rewrite<'_, '_, '_>, property: &PropertyDefinition<'_>) -> Option<Target> {
    match &property.key {
        PropertyKey::PrivateIdentifier(private) => {
            let constant = rewrite.privates.get(private.name.as_str())?;
            let access = format!("this[{constant}]");
            let name = rewrite.privates.unit_name(private.name.as_str())?;
            Some(Target::named(access, name))
        }
        PropertyKey::StaticIdentifier(identifier) => {
            let name = identifier.name.as_str();
            Some(Target::named(format!("this.{name}"), name))
        }
        // A computed name is known to the running code alone; a quoted or a numeric one goes with it
        _ => Some(Target {
            access: format!("this[{COMPUTED_KEY}]"),
            name: None,
        }),
    }
}

/// The body of the method that makes a field again in a living instance.
fn made_again(
    rewrite: &Rewrite<'_, '_, '_>,
    property: &PropertyDefinition<'_>,
    target: &Target,
    value: &str,
) -> String {
    let assignment = format!("{} = {value};", target.access);
    if target.name.is_some() {
        return assignment;
    }
    let key = rewrite.edits.slice(property.key.span());
    format!("const {COMPUTED_KEY} = {key};\nif (!({COMPUTED_KEY} in this)) {assignment}")
}

/// What the language calls the function a field is given, where the text says the field's name.
fn function_name(property: &PropertyDefinition<'_>) -> Option<String> {
    match &property.key {
        PropertyKey::PrivateIdentifier(private) => Some(format!("#{}", private.name)),
        key => key.static_name().as_ref()?.as_str().map(str::to_owned),
    }
}

/// Puts text around what is at `span`, outside of what is around it already.
fn surround(rewrite: &mut Rewrite<'_, '_, '_>, span: Span, before: &str, after: &str) {
    rewrite.edits.prepend_right(span.start, before);
    rewrite.edits.append_left(span.end, after);
}

/// Marks the initializers of the instance fields. One that is only a value is made again like any
/// other but runs under no mark: it registers nothing, and a class may make thousands of instances.
pub(super) fn wrap_fields(
    rewrite: &mut Rewrite<'_, '_, '_>,
    body: &ClassBody<'_>,
) -> serde_json::Result<()> {
    for member in &body.body {
        let ClassElement::PropertyDefinition(property) = member else {
            continue;
        };
        let Some(value) = property.value.as_ref().filter(|_| !property.r#static) else {
            continue;
        };
        let Some(target) = target_of(rewrite, property) else {
            continue;
        };
        let span = value.span();
        let held = matches!(property.key, PropertyKey::PrivateIdentifier(_))
            .then(|| format!("void ({} = ", target.access));
        if !expression_uses_super(value) {
            if let Some(name) = function_name(property) {
                let (before, after) = name_around(value, &name);
                surround(rewrite, span, &before, &after);
            }
            let text = rewrite.edits.original(property.span);
            let again = made_again(rewrite, property, &target, &rewrite.edits.slice(span));
            let mark = rewrite.add_unit(text, target.name, &again)?;
            if !is_inert(value) {
                let open = format!("{HELPER}.field(this, {mark}, () => (");
                surround(rewrite, span, &open, "))");
            }
        }
        if let Some(open) = held {
            surround(rewrite, span, &open, ")");
        }
    }
    Ok(())
}
