//! The at-rules that decide where their content sits: `@media`, `@container`, `@layer`, `@scope`.

use crate::javascript::number::js_trim;
use crate::media::{parse_container_query, parse_media_query, ContainerQuery, MediaQuery};
use crate::selectors::{parse_selector_list, split_list};
use crate::stylesheet::parse::{Reader, ScopeBounds};
use crate::stylesheet::scope::scope_selector_list;
use crate::stylesheet::supports::supports;

const MEDIA_RULE: &str = "@media";
pub(crate) const LAYER_RULE: &str = "@layer";
const CONTAINER_RULE: &str = "@container";
const STARTING_STYLE_RULE: &str = "@starting-style";
const SCOPE_RULE: &str = "@scope";
const SUPPORTS_RULE: &str = "@supports";
const LIMIT_WORD_LENGTH: usize = 2;

#[derive(Debug, Clone)]
pub(crate) struct Scoping {
    /// The root as the selectors write it, scoped to the component.
    pub(crate) root: String,
    pub(crate) bounds: Option<ScopeBounds>,
}

/// What must hold for the rules of a block to apply.
#[derive(Debug, Clone, Default)]
pub(crate) struct Place {
    pub(crate) media: Vec<MediaQuery>,
    pub(crate) containers: Vec<ContainerQuery>,
    pub(crate) layer: Option<String>,
    pub(crate) scope: Option<Scoping>,
    /// Inside `@starting-style`.
    pub(crate) is_starting: bool,
}

// The text between the parentheses that open the text, and where they close.
fn parenthesised(text: &str) -> Option<(&str, usize)> {
    let mut depth = 0_i32;
    for (i_byte, byte) in text.bytes().enumerate() {
        match byte {
            b'(' => depth += 1,
            b')' => depth -= 1,
            _ => {}
        }

        let is_closed = depth == 0;
        if is_closed {
            let open = text.find('(')?;
            return Some((text.get(open + 1..i_byte)?, i_byte + 1));
        }
    }

    None
}

// `to (<limit>)`: the limit, when it is all that is written.
fn limit_of(after_root: &str) -> Option<&str> {
    let word = after_root.get(..LIMIT_WORD_LENGTH)?;
    let rest = after_root.get(LIMIT_WORD_LENGTH..)?.trim_start();
    let is_limit = word.eq_ignore_ascii_case("to") && rest.starts_with('(');
    if !is_limit {
        return None;
    }

    let (inner, end) = parenthesised(rest)?;
    let is_whole = end == rest.len();
    is_whole.then_some(inner)
}

// `@scope (.card) to (.limit)`: the root and the optional limit, or the reason it is skipped.
fn scope_of(reader: &mut Reader<'_>, prelude: &str, place: &Place) -> Option<Place> {
    let rest = js_trim(prelude.get(SCOPE_RULE.len()..).unwrap_or_default());
    let root = rest.starts_with('(').then(|| parenthesised(rest)).flatten();
    let after_root = root.map_or("", |(_, end)| js_trim(rest.get(end..).unwrap_or_default()));
    let limit = limit_of(after_root);
    let is_shape = after_root.is_empty() || limit.is_some();
    let Some((inner, _)) = root.filter(|_| is_shape) else {
        reader.problem(&format!(
            "{prelude} is skipped: write @scope (<root>) or @scope (<root>) to (<limit>)"
        ));
        return None;
    };

    let root_text = scope_selector_list(inner, reader.scope);
    let roots = parse_selector_list(&root_text);
    let limits = limit.map_or_else(
        || Ok(Vec::new()),
        |text| parse_selector_list(&scope_selector_list(text, None)),
    );
    match (roots, limits) {
        (Ok(roots), Ok(limits)) => Some(Place {
            scope: Some(Scoping {
                root: root_text,
                bounds: (!limits.is_empty()).then_some(ScopeBounds { roots, limits }),
            }),
            ..place.clone()
        }),
        (Err(error), _) | (_, Err(error)) => {
            reader.problem(&format!("{prelude} is skipped: {error}"));
            None
        }
    }
}

/// `@layer a, b;` names layers, and so fixes their order, without a block.
pub(crate) fn declare_layers(reader: &mut Reader<'_>, statement: &str, parent: Option<&str>) {
    for name in split_list(statement.get(LAYER_RULE.len()..).unwrap_or_default()) {
        let full = parent.map_or_else(|| name.to_owned(), |outer| format!("{outer}.{name}"));
        reader.declare_layer(full);
    }
}

fn layer_of(reader: &mut Reader<'_>, prelude: &str, place: &Place) -> Place {
    let written = js_trim(prelude.get(LAYER_RULE.len()..).unwrap_or_default());
    let own = if written.is_empty() {
        format!("anonymous-{}", reader.layers.len())
    } else {
        written.to_owned()
    };
    let name = match &place.layer {
        Some(outer) => format!("{outer}.{own}"),
        None => own,
    };
    reader.declare_layer(name.clone());
    Place {
        layer: Some(name),
        ..place.clone()
    }
}

/// The place an at-rule's content sits in, or `None` with the reason it is skipped.
pub(crate) fn place_of(
    reader: &mut Reader<'_>,
    prelude: &str,
    place: &Place,
    is_nested: bool,
) -> Option<Place> {
    let lower = prelude.to_lowercase();
    let is_starting_style = lower == STARTING_STYLE_RULE;
    let after = |rule: &str| prelude.get(rule.len()..).unwrap_or_default();
    let mut inside = place.clone();
    let failure = if lower.starts_with(CONTAINER_RULE) {
        parse_container_query(after(CONTAINER_RULE))
            .map(|query| inside.containers.push(query))
            .err()
    } else if lower.starts_with(SCOPE_RULE) {
        if is_nested {
            reader.problem(&format!(
                "{prelude} is skipped: @scope goes around rules, not inside one"
            ));
            return None;
        }

        return scope_of(reader, prelude, place);
    } else if lower.starts_with(MEDIA_RULE) {
        parse_media_query(after(MEDIA_RULE))
            .map(|query| inside.media.push(query))
            .err()
    } else if lower.starts_with(LAYER_RULE) {
        return Some(layer_of(reader, prelude, place));
    } else if is_starting_style {
        inside.is_starting = true;
        return Some(inside);
    } else if lower.starts_with(SUPPORTS_RULE) {
        // Asked once, when the sheet is read: what the engine supports never changes while it runs.
        return supports(after(SUPPORTS_RULE)).then_some(inside);
    } else {
        let name = prelude
            .split(char::is_whitespace)
            .next()
            .unwrap_or_default();
        reader.problem(&format!("{name} is not supported"));
        return None;
    };

    if let Some(error) = failure {
        reader.problem(&format!("{prelude} is skipped: {error}"));
        return None;
    }

    Some(inside)
}
