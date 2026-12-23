//! The at-rules that decide where their content sits: `@media`, `@container`, `@layer`, `@scope`,
//! `@supports` and `@starting-style`.

use std::sync::Arc;

use crate::javascript::number::js_trim;
use crate::media::{parse_container_query, parse_media_query_with, ContainerQuery, MediaQuery};
use crate::selectors::{parse_selector_list, read_selectors, ComplexSelector, SelectorContext};
use crate::stylesheet::parse::{Around, Reader, ScopeBounds};
use crate::stylesheet::supports::supports;
use crate::syntax::{after_word, closing, is_identifier, parenthesized, split_top};

const LAYER_SEPARATOR: u8 = b'.';
const PAGE_ROOT: &str = ":root";
const WAYS_TO_WRITE: &str =
    "write @scope, @scope (<root>), @scope to (<limit>) or @scope (<root>) to (<limit>)";

/// What must hold for the rules of a block to apply.
#[derive(Debug, Clone, Default)]
pub(crate) struct Place {
    pub(crate) media: Vec<MediaQuery>,
    pub(crate) containers: Vec<ContainerQuery>,
    pub(crate) layer: Option<String>,
    /// The `@scope`s, the outermost first.
    pub(crate) scopes: Vec<Arc<ScopeBounds>>,
    /// Inside `@starting-style`.
    pub(crate) is_starting: bool,
    /// Inside `:global { ... }`.
    pub(crate) is_global: bool,
}

// `(<root>) to (<limit>)`: either, both or none.
fn scope_parts(written: &str) -> Option<(Option<&str>, Option<&str>)> {
    let (root, rest) = if written.starts_with('(') {
        let close = closing(written, 0)?;
        let rest = js_trim(written.get(close + 1..)?);
        (written.get(1..close), rest)
    } else {
        (None, written)
    };
    if rest.is_empty() {
        return Some((root, None));
    }

    let limit = after_word(rest, "to").and_then(parenthesized)?;
    Some((root, Some(limit)))
}

// The selectors of a prelude; those that can never match leave the scope without a root or a limit.
fn bounds_of(
    reader: &mut Reader<'_>,
    prelude: &str,
    text: &str,
    context: &SelectorContext,
) -> Result<Vec<ComplexSelector>, String> {
    let found = read_selectors(text, context)?;
    for note in found.notes {
        reader.problem(&format!("{prelude}: {note}"));
    }

    Ok(found.selectors)
}

fn scope_of(
    reader: &mut Reader<'_>,
    prelude: &str,
    written: &str,
    around: Option<&Around>,
    place: &Place,
) -> Result<Place, String> {
    let (root, limit) = scope_parts(written).ok_or_else(|| WAYS_TO_WRITE.to_owned())?;
    let roots = match root {
        // The root is where `&` and an outer `:scope` still mean what they mean around it.
        Some(root) => {
            let context = SelectorContext {
                is_rooted: false,
                ..reader.context(place, around)
            };
            let is_relative = context.parents.is_some() && !root.contains('&');
            let context = SelectorContext {
                parents: context.parents.filter(|_| !is_relative),
                ..context
            };
            bounds_of(reader, prelude, root, &context)?
        }
        None => parse_selector_list(PAGE_ROOT)?,
    };
    let limits = match limit {
        Some(limit) => {
            let context = SelectorContext {
                is_rooted: true,
                namespaces: Arc::clone(&reader.namespaces),
                ..SelectorContext::default()
            };
            bounds_of(reader, prelude, limit, &context)?
        }
        None => Vec::new(),
    };
    let mut inside = place.clone();
    inside.scopes.push(Arc::new(ScopeBounds { roots, limits }));
    Ok(inside)
}

fn is_layer_name(name: &str) -> bool {
    split_top(name, LAYER_SEPARATOR)
        .into_iter()
        .all(is_identifier)
}

fn full_name(outer: Option<&str>, own: &str) -> String {
    outer.map_or_else(|| own.to_owned(), |outer| format!("{outer}.{own}"))
}

/// `@layer a, b;` names layers, and so fixes their order, without a block.
pub(crate) fn declare_layers(reader: &mut Reader<'_>, names: &str, parent: Option<&str>) {
    for name in split_top(names, b',') {
        if is_layer_name(name) {
            reader.declare_layer(full_name(parent, name));
        } else {
            reader.problem(&format!("@layer {names}: \"{name}\" is not a layer name"));
        }
    }
}

fn layer_of(reader: &mut Reader<'_>, written: &str, place: &Place) -> Result<Place, String> {
    let own = if written.is_empty() {
        format!("anonymous-{}", reader.layers.len())
    } else {
        written.to_owned()
    };
    if !is_layer_name(&own) {
        return Err(format!("\"{own}\" is not a layer name"));
    }

    let name = full_name(place.layer.as_deref(), &own);
    reader.declare_layer(name.clone());
    Ok(Place {
        layer: Some(name),
        ..place.clone()
    })
}

/// The place an at-rule's content sits in, or `None` with the reason it is skipped.
pub(crate) fn place_of(
    reader: &mut Reader<'_>,
    prelude: &str,
    place: &Place,
    around: Option<&Around>,
) -> Option<Place> {
    let after = |rule: &str| after_word(prelude, rule);
    let mut inside = place.clone();
    let found = if let Some(written) = after("@container") {
        parse_container_query(written).map(|query| {
            inside.containers.push(query);
            inside
        })
    } else if let Some(written) = after("@media") {
        parse_media_query_with(written, &reader.custom_media).map(|query| {
            inside.media.push(query);
            inside
        })
    } else if let Some(written) = after("@scope") {
        scope_of(reader, prelude, written, around, place)
    } else if let Some(written) = after("@layer") {
        layer_of(reader, written, place)
    } else if after("@starting-style").is_some() {
        inside.is_starting = true;
        Ok(inside)
    } else if let Some(written) = after("@supports") {
        // Asked once, when the sheet is read: what the engine supports never changes while it runs.
        return supports(written).then_some(inside);
    } else {
        let name = prelude
            .split(char::is_whitespace)
            .next()
            .unwrap_or_default();
        reader.problem(&format!("{name} is not supported"));
        return None;
    };
    found
        .map_err(|error| reader.problem(&format!("{prelude} is skipped: {error}")))
        .ok()
}
