//! Points a module's own top-level functions at their newest version: a
//! continuation of an older version (a fetch's answer, a stream's data, a timer) that calls one by
//! name then runs the new code, as one that calls an imported function already does.
//!
//! `name = __vite_ssr_forward__("name", name);` goes on the first line, before the module's code,
//! so no line moves. The evaluator answers one function per module and name, which calls the version
//! that ran last.

use std::fmt::Write as _;

use oxc::ast::ast::{Declaration, Function, Program, Statement};

/// The helper the evaluator passes, after the others.
pub(super) const FORWARD: &str = "__vite_ssr_forward__";

fn declared(function: &Function<'_>) -> Option<String> {
    let is_plain = function.body.is_some() && !function.declare;
    function
        .id
        .as_ref()
        .filter(|_| is_plain)
        .map(|id| id.name.to_string())
}

/// The names of the functions `program` declares at its top level, its exported ones included and
/// its default export left out, as the component a framework compiled it to stays as it is.
fn top_level_functions(program: &Program<'_>) -> Vec<String> {
    program
        .body
        .iter()
        .filter_map(|statement| match statement {
            Statement::FunctionDeclaration(function) => declared(function),
            Statement::ExportDeclaration(export) => match &export.declaration {
                Declaration::FunctionDeclaration(function) => declared(function),
                _ => None,
            },
            _ => None,
        })
        .collect()
}

/// What goes before the module's code: each top-level function bound to its forwarder. A function
/// declaration is hoisted, so it is there to bind before any statement runs.
pub(super) fn forwarding(program: &Program<'_>) -> String {
    let mut text = String::new();
    for name in top_level_functions(program) {
        // Writing to a `String` cannot fail
        let _ = write!(text, "{name} = {FORWARD}(\"{name}\", {name});");
    }
    text
}
