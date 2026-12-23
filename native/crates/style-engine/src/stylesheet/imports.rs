//! `@import`: another stylesheet, whole or under a layer, a condition of `@supports` or a media query.

use std::borrow::Cow;

use crate::javascript::number::js_trim;
use crate::media::{parse_media_query_with, CustomMedia};
use crate::stylesheet::pieces::{pieces, Piece};
use crate::stylesheet::supports::supports;
use crate::syntax::{after_word, call_argument, string_text, without_comments, words};

/// One `@import` of a stylesheet.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Import {
    /// What it imports, as written: a path beside the stylesheet, or a package's file.
    pub specifier: String,
    /// The at-rules around the imported rules, the outermost first; empty for a plain import.
    pub conditions: Vec<String>,
}

// `url(a.css)`, `url("a.css")` or `"a.css"`.
fn specifier_of(word: &str) -> Option<String> {
    let inside = call_argument(word, "url").map(js_trim);
    let is_url = inside.is_some();
    let written = inside.unwrap_or(word);
    let named = string_text(written).map(Cow::into_owned);
    named
        .or_else(|| is_url.then(|| written.to_owned()))
        .filter(|specifier| !specifier.is_empty())
}

/// Reads what an `@import` says after its name.
pub(crate) fn read_import(written: &str, custom: &CustomMedia) -> Result<Import, String> {
    let parts = words(written);
    let (first, rest) = parts
        .split_first()
        .ok_or("write @import \"<file>\" layer(<name>) supports(<condition>) <media query>")?;
    let specifier =
        specifier_of(first).ok_or_else(|| format!("\"{first}\" is not a \"file\" or a url()"))?;
    let mut import = Import {
        specifier,
        conditions: Vec::new(),
    };
    let mut rest = rest;
    if let Some((word, after)) = rest.split_first() {
        let is_anonymous = word.eq_ignore_ascii_case("layer");
        let name = if is_anonymous {
            Some("")
        } else {
            call_argument(word, "layer")
        };
        if let Some(name) = name {
            import
                .conditions
                .push(js_trim(&format!("@layer {name}")).to_owned());
            rest = after;
        }
    }

    let condition = rest
        .split_first()
        .and_then(|(word, after)| Some((call_argument(word, "supports")?, after)));
    if let Some((condition, after)) = condition {
        // `supports(gap: 1px)` leaves out the parentheses of a lone declaration.
        let is_declaration = !supports(condition) && supports(&format!("({condition})"));
        import.conditions.push(if is_declaration {
            format!("@supports ({condition})")
        } else {
            format!("@supports {condition}")
        });
        rest = after;
    }

    let query = rest.join(" ");
    if !query.is_empty() {
        parse_media_query_with(&query, custom)?;
        import.conditions.push(format!("@media {query}"));
    }

    Ok(import)
}

/// The `@import`s of a stylesheet that count (those before every rule), in order, and its text
/// without them.
pub fn imports_of(css: &str) -> (Vec<Import>, String) {
    let text = without_comments(css);
    let mut imports = Vec::new();
    let mut kept = text.clone();
    for piece in pieces(&text) {
        let Piece::Statement(statement) = piece else {
            break;
        };
        let read = after_word(statement, "@import")
            .and_then(|written| read_import(written, &CustomMedia::default()).ok());
        if let Some(import) = read {
            imports.push(import);
            kept = kept.replacen(statement, "", 1);
        }
    }

    (imports, kept)
}
