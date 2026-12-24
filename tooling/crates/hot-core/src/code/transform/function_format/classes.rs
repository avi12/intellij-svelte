//! Lets a swap reach the live instances of a module's top-level classes. Each class gets, in its
//! body, a field that tells the evaluator about every instance as it is built, a static method that
//! gives an instance the public fields it lacks, and, after it, a call that tells the evaluator
//! which class is the newest, whether it has `#private` members, which an instance of an older one
//! may lack, and the function that fills in fields (`undefined` when it has none). The evaluator
//! moves the instances of an older one to its prototype.
//!
//! An evaluator that does not pass the two helpers sees no change: each use asks `typeof` first.
//!
//! Nothing here moves a line, and nothing is put in a constructor, so custom constructors, `super`
//! calls and `#private` members all stay as they were written.

use oxc::ast::ast::{
    Class, Declaration, ExportDefaultDeclarationKind, Program, PropertyKey, Statement,
};
use oxc::span::{GetSpan, Span};

use crate::code::transform::function_format::{fields, quoted};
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
/// What the functions that fill in fields are called, before the number of the class.
const FILLER: &str = "__vite_ssr_fields_";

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
    let mut members = class.body.body.iter();
    members.any(|member| {
        member
            .property_key()
            .is_some_and(PropertyKey::is_private_identifier)
    })
}

/// The function that gives an instance the public fields it lacks, from the class's initializers; none
/// when the class has none.
///
/// It is a declaration of its own, after the module's last statement: it hoists, and an initializer of
/// several lines moves none of the module's.
fn filler(source: &str, class: &Class<'_>, edits: &[Edit], name: &str) -> Option<String> {
    let fills = fields::fills(source, class, edits, INSTANCE)?;
    let is_empty = fills.is_empty();
    Some(if is_empty {
        fills
    } else {
        format!("function {name}({INSTANCE}){{{fills}}}")
    })
}

/// The edits that make each top-level class known to the evaluator, by the other `edits`, which are
/// sorted: a copy of an initializer is made of what it became. None when a class is not where the
/// source is.
pub(super) fn tracking(source: &str, program: &Program<'_>, edits: &[Edit]) -> Option<Vec<Edit>> {
    let mut found = Vec::new();
    let mut fillers = String::new();
    for (i_class, class) in top_level_classes(program).into_iter().enumerate() {
        let Some(id) = &class.id else {
            continue;
        };
        let name = quoted(&id.name);
        let is_private = has_private(class);
        let filler_name = format!("{FILLER}{i_class}__");
        let filler = filler(source, class, edits, &filler_name)?;
        let (fill, given) = if filler.is_empty() {
            (String::new(), "undefined")
        } else {
            (format!("{filler_name}({INSTANCE});"), &*filler_name)
        };
        let body_start = class.body.span.start.saturating_add(1);
        let field = format!(
            "[{INSTANCE_KEY}]=typeof {TRACK}===\"function\"?{TRACK}(this,{name},{is_private}):undefined;static [{FIELDS_KEY}]({INSTANCE}){{{fill}}}"
        );
        found.push((Span::new(body_start, body_start), field));
        found.push((
            Span::new(class.span.end, class.span.end),
            format!(
                ";typeof {CLASS}===\"function\"&&{CLASS}({name}, {}, {is_private}, {given});",
                id.name
            ),
        ));
        fillers.push_str(&filler);
    }
    if let Some(last) = program.body.last() {
        let end = last.span().end;
        found.push((Span::new(end, end), fillers));
    }
    Some(found)
}
