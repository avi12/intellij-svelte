//! The at-rules without a block: `@charset`, `@import`, `@namespace`, `@layer a, b` and
//! `@custom-media`.

use std::sync::Arc;

use crate::javascript::number::js_trim;
use crate::media::parse_custom_media;
use crate::stylesheet::imports::read_import;
use crate::stylesheet::parse::Reader;
use crate::stylesheet::places::{declare_layers, Place};
use crate::syntax::{after_word, call_argument, string_text, words};

const UTF_8: &str = "utf-8";

// `@namespace svg url(http://www.w3.org/2000/svg)`: a prefix and what it names.
fn read_namespace(reader: &mut Reader<'_>, written: &str) -> Result<(), String> {
    let parts = words(written);
    let (prefix, address) = match parts.as_slice() {
        [address] => (None, *address),
        [prefix, address] => (Some(*prefix), *address),
        _ => return Err("write @namespace <prefix> url(<address>)".to_owned()),
    };
    let inside = call_argument(address, "url").map_or(address, js_trim);
    let url = string_text(inside).map_or_else(|| inside.to_owned(), Into::into);
    Arc::make_mut(&mut reader.namespaces).declare(prefix, &url);
    Ok(())
}

/// Reads an at-rule without a block.
pub(crate) fn read_at_statement(
    reader: &mut Reader<'_>,
    statement: &str,
    place: &Place,
    is_nested: bool,
) {
    let is_early = !reader.has_begun && !is_nested;
    if let Some(names) = after_word(statement, "@layer").filter(|_| !is_nested) {
        declare_layers(reader, names, place.layer.as_deref());
        return;
    }

    let read = if let Some(charset) = after_word(statement, "@charset") {
        // Every file is read as UTF-8, whatever it says.
        let is_utf_8 = string_text(charset).is_some_and(|name| name.eq_ignore_ascii_case(UTF_8));
        is_utf_8
            .then_some(())
            .ok_or_else(|| "every stylesheet is read as \"utf-8\"".to_owned())
    } else if let Some(written) = after_word(statement, "@import") {
        if is_early {
            read_import(written, &reader.custom_media).map(|_| ())
        } else {
            Err("it goes before every rule".to_owned())
        }
    } else if let Some(written) = after_word(statement, "@namespace") {
        if is_early {
            read_namespace(reader, written)
        } else {
            Err("it goes before every rule".to_owned())
        }
    } else if let Some(written) = after_word(statement, "@custom-media") {
        parse_custom_media(written, &reader.custom_media).map(|(name, query)| {
            reader.custom_media.insert(name, query);
        })
    } else {
        reader.problem(&format!("{statement} is not supported"));
        return;
    };
    if let Err(reason) = read {
        reader.problem(&format!("{statement} is skipped: {reason}"));
    }
}
