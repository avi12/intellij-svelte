//! Tells the evaluator of each instance of a top-level class, by a call in the constructor. A field
//! would be a property that lists of the instance show, and no field, a private one neither, can be
//! given to an instance that a base class froze (V8's `--js-nonextensible-applies-to-private`).

use oxc::ast::ast::{
    CallExpression, Class, ClassElement, Expression, Function, MethodDefinitionKind,
};
use oxc::ast_visit::{walk, Visit};
use oxc::span::Span;
use oxc::syntax::scope::ScopeFlags;

use crate::code::transform::Edit;

/// The function of the module that tells of an instance and answers it.
const TRACKED: &str = "__vite_ssr_tracked__";
/// What the evaluator passes for it to call.
const TRACK: &str = "__vite_ssr_track__";

/// The declaration of the function the constructors call, for the end of the module.
pub(super) fn declaration() -> String {
    format!(
        "function {TRACKED}(instance,name,isPrivate){{typeof {TRACK}===\"function\"&&{TRACK}(instance,name,isPrivate);return instance;}}"
    )
}

/// Puts each `super(...)` of a constructor, which answers the instance, in the call.
struct Supers<'t> {
    after: &'t str,
    edits: Vec<Edit>,
}

impl<'a> Visit<'a> for Supers<'_> {
    fn visit_call_expression(&mut self, call: &CallExpression<'a>) {
        walk::walk_call_expression(self, call);
        if matches!(call.callee, Expression::Super(_)) {
            let place = |offset| Span::new(offset, offset);
            self.edits
                .push((place(call.span.start), format!("{TRACKED}(")));
            self.edits
                .push((place(call.span.end), self.after.to_owned()));
        }
    }

    /// The function within, and the class, call a `super` of their own; an arrow function calls this.
    fn visit_function(&mut self, _: &Function<'a>, _: ScopeFlags) {}

    fn visit_class(&mut self, _: &Class<'a>) {}
}

fn constructor_of<'b, 'a>(class: &'b Class<'a>) -> Option<&'b Function<'a>> {
    class.body.body.iter().find_map(|member| match member {
        ClassElement::MethodDefinition(method)
            if method.kind == MethodDefinitionKind::Constructor =>
        {
            Some(&*method.value)
        }
        _ => None,
    })
}

/// The edits of one class, `name` quoted. They go before the ones that end statements, since a
/// `super()` may be the end of one.
pub(super) fn edits(class: &Class<'_>, name: &str, is_private: bool) -> Vec<Edit> {
    let after = format!(",{name},{is_private})");
    let is_derived = class.heritage.is_some();
    let inside = |start: u32, text: String| {
        let place = start.saturating_add(1);
        vec![(Span::new(place, place), text)]
    };
    let Some(constructor) = constructor_of(class) else {
        let made = if is_derived {
            "super(...arguments)"
        } else {
            "this"
        };
        let text = format!("constructor(){{{TRACKED}({made}{after};}}");
        return inside(class.body.span.start, text);
    };
    if is_derived {
        let mut supers = Supers {
            after: &after,
            edits: Vec::new(),
        };
        walk::walk_function(&mut supers, constructor, ScopeFlags::Function);
        return supers.edits;
    }
    let body = constructor.body.as_ref();
    body.map_or_else(Vec::new, |body| {
        inside(body.span.start, format!("{TRACKED}(this{after};"))
    })
}
