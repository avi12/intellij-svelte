//! Each field initializer runs under its own mark.

use oxc::ast::ast::{ClassBody, ClassElement, PropertyDefinition, PropertyKey};
use oxc::span::GetSpan;

use crate::classes::rewrite::Rewrite;
use crate::classes::search::expression_uses_super;
use crate::classes::HELPER;

/// How a field is written to, and the name its unit says it sets.
struct Target {
    access: String,
    name: String,
}

fn target_of(rewrite: &Rewrite<'_, '_, '_>, property: &PropertyDefinition<'_>) -> Option<Target> {
    match &property.key {
        PropertyKey::PrivateIdentifier(private) => {
            let constant = rewrite.privates.get(private.name.as_str())?;
            Some(Target {
                access: format!("this[{constant}]"),
                name: rewrite.privates.unit_name(private.name.as_str())?,
            })
        }
        PropertyKey::StaticIdentifier(identifier) => {
            let name = identifier.name.as_str();
            Some(Target {
                access: format!("this.{name}"),
                name: name.to_owned(),
            })
        }
        _ => None,
    }
}

/// Marks the initializers of the instance fields.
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
        if expression_uses_super(value) {
            continue;
        }
        let span = value.span();
        let text = rewrite.edits.original(property.span);
        let assignment = format!("{} = {};", target.access, rewrite.edits.slice(span));
        let mark = rewrite.add_unit(text, Some(target.name), &assignment)?;
        let open = format!("{HELPER}.field(this, {mark}, () => (");
        rewrite.edits.prepend_right(span.start, &open);
        rewrite.edits.append_left(span.end, "))");
    }
    Ok(())
}
