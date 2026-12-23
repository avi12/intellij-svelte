//! Lets a swap reach the live instances of a module's top-level classes. Each class gets, in its
//! body, a field that tells the evaluator about every instance as it is built, a static method that
//! gives an instance the public fields it lacks, and, after it, a call that tells the evaluator
//! which class is the newest. The evaluator moves the instances of an older one to its prototype.
//!
//! An evaluator that does not pass the two helpers sees no change: each use asks `typeof` first.
//!
//! Nothing here adds a line, and nothing is put in a constructor, so custom constructors, `super`
//! calls and `#private` members all stay as they were written.

use std::fmt::Write as _;

use oxc::ast::ast::{
    Class, ClassElement, Declaration, ExportDefaultDeclarationKind, Program, PropertyKey, Statement,
};
use oxc::span::{GetSpan, Span};

use crate::code::transform::function_format::quoted;
use crate::code::transform::Edit;

/// What the evaluator passes for a class as its instance is built.
const TRACK: &str = "__vite_ssr_track__";
/// What the evaluator passes for the newest version of a class.
const CLASS: &str = "__vite_ssr_class__";
/// The key of the field of each instance that tells the evaluator of it, shared by every evaluator.
const INSTANCE_KEY: &str = "Symbol.for(\"vscode-svelte.instance\")";
/// What the instance is called where its fields are filled in: a name that no initializer means.
const INSTANCE: &str = "__vite_ssr_instance__";
/// The key of the static method that fills in public fields an instance lacks.
const FIELDS_KEY: &str = "Symbol.for(\"vscode-svelte.fields\")";

/// The top-level classes of `program` that have a name, exports and a default one included.
fn top_level_classes<'p, 'a>(program: &'p Program<'a>) -> Vec<&'p Class<'a>> {
    program
        .body
        .iter()
        .filter_map(|statement| match statement {
            Statement::ClassDeclaration(class) => Some(&**class),
            Statement::ExportDeclaration(export) => match &export.declaration {
                Declaration::ClassDeclaration(class) => Some(&**class),
                _ => None,
            },
            Statement::ExportDefaultDeclaration(export) => match &export.declaration {
                ExportDefaultDeclarationKind::ClassDeclaration(class) => Some(&**class),
                _ => None,
            },
            _ => None,
        })
        .filter(|class| class.id.is_some())
        .collect()
}

/// Whether any member of the class is `#private`, which belongs to the class that made the instance.
fn has_private(class: &Class<'_>) -> bool {
    class.body.body.iter().any(|element| match element {
        ClassElement::PropertyDefinition(property) => {
            matches!(property.key, PropertyKey::PrivateIdentifier(_))
        }
        ClassElement::MethodDefinition(method) => {
            matches!(method.key, PropertyKey::PrivateIdentifier(_))
        }
        ClassElement::AccessorProperty(accessor) => {
            matches!(accessor.key, PropertyKey::PrivateIdentifier(_))
        }
        _ => false,
    })
}

/// The statements that give an instance a public field it lacks, from the class's own initializers.
/// A field with a computed key, or whose initializer uses `super`, is left out.
fn fills(source: &str, class: &Class<'_>) -> String {
    let mut text = String::new();
    for element in &class.body.body {
        let ClassElement::PropertyDefinition(property) = element else {
            continue;
        };
        let is_instance_field = !property.r#static && !property.declare;
        if !is_instance_field {
            continue;
        }
        let Some(name) = property
            .key
            .static_name()
            .and_then(|name| name.as_str().map(str::to_owned))
        else {
            continue;
        };
        let value = match &property.value {
            Some(expression) => {
                let span = expression.span();
                let start = usize::try_from(span.start).unwrap_or_default();
                let end = usize::try_from(span.end).unwrap_or_default();
                let written = source.get(start..end).unwrap_or("undefined");
                if written.contains("super") {
                    continue;
                }
                written
            }
            None => "undefined",
        };
        let key = quoted(&name);
        // `this` in the initializer is the instance, as it is while a field is initialized
        let _ = write!(
            text,
            "if(!({key} in {INSTANCE})){{{INSTANCE}[{key}]=(function(){{return ({value});}}).call({INSTANCE});}}"
        );
    }
    text
}

/// The edits that make each top-level class known to the evaluator.
pub(super) fn tracking(source: &str, program: &Program<'_>) -> Vec<Edit> {
    let mut edits = Vec::new();
    for class in top_level_classes(program) {
        let Some(name) = class.id.as_ref().map(|id| id.name.to_string()) else {
            continue;
        };
        let private = has_private(class);
        let body_start = class.body.span.start.saturating_add(1);
        let field = format!(
            "[{INSTANCE_KEY}]=typeof {TRACK}===\"function\"?{TRACK}(this,{},{private}):undefined;static [{FIELDS_KEY}]({INSTANCE}){{{}}}",
            quoted(&name),
            fills(source, class)
        );
        edits.push((Span::new(body_start, body_start), field));
        edits.push((
            Span::new(class.span.end, class.span.end),
            format!(
                ";typeof {CLASS}===\"function\"&&{CLASS}({}, {name});",
                quoted(&name)
            ),
        ));
    }
    edits
}
