//! Writing Kotlin source: literals escaped in one place, and files laid out the
//! way ktlint wants them, so what the build generates passes the host's checks.

use std::fmt::Write as _;

use serde::Serialize;

/// The package every class of the host lives under.
const HOST_PACKAGE: &str = "com.avi12.intellijsvelte";
/// The interface every extension of the host implements, in which it says that it needs no index.
pub(crate) const HOST_EXTENSION: &str = "com.avi12.intellijsvelte.extensions.HostExtension";
/// The folder of the host's sources the generated classes go to, and their package.
const GENERATED: &str = "generated";
/// ktlint's import order: everything else first, then java, javax and kotlin.
const LATE_ROOTS: [&str; 3] = ["java.", "javax.", "kotlin."];

/// A generated Kotlin file: where it goes in the host's sources, and its text.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub(crate) struct KotlinFile {
    pub(crate) path: String,
    pub(crate) text: String,
}

/// The full name of a generated class, as `plugin.xml` names it.
pub(crate) fn generated_class(name: &str) -> String {
    format!("{HOST_PACKAGE}.{GENERATED}.{name}")
}

/// Appends a string as a Kotlin literal: quotes, backslashes, dollars and control characters escaped.
pub(crate) fn write_kotlin_string(out: &mut String, text: &str) {
    out.push('"');
    for character in text.chars() {
        match character {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '$' => out.push_str("\\$"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            control if control < ' ' => {
                let _ = write!(out, "\\u{:04x}", u32::from(control));
            }
            other => out.push(other),
        }
    }
    out.push('"');
}

/// A string as a Kotlin literal.
pub(crate) fn kotlin_string(text: &str) -> String {
    let mut out = String::with_capacity(text.len() + 2);
    write_kotlin_string(&mut out, text);
    out
}

fn import_rank(name: &str) -> i8 {
    LATE_ROOTS
        .iter()
        .zip(0_i8..)
        .find_map(|(root, rank)| name.starts_with(root).then_some(rank))
        .unwrap_or(-1)
}

/// A generated Kotlin file, named after its class.
pub(crate) fn kotlin_file(name: &str, imports: &[&str], declaration: &[String]) -> KotlinFile {
    let mut sorted: Vec<&str> = imports.to_vec();
    sorted.sort_by(|left, right| {
        import_rank(left)
            .cmp(&import_rank(right))
            .then(left.cmp(right))
    });
    sorted.dedup();
    let mut text = format!("package {HOST_PACKAGE}.{GENERATED}\n\n");
    for imported in &sorted {
        text.push_str("import ");
        text.push_str(imported);
        text.push('\n');
    }
    if !sorted.is_empty() {
        text.push('\n');
    }
    for line in declaration {
        text.push_str(line);
        text.push('\n');
    }
    KotlinFile {
        path: format!("{}.kt", generated_class(name).replace('.', "/")),
        text,
    }
}
