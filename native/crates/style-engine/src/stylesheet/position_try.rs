//! `@position-try --name { ... }`: another way to place an element, for when the first does not fit.

use crate::javascript::number::js_trim;
use crate::stylesheet::declarations::{parse_declarations, Declaration};

pub(crate) const POSITION_TRY_RULE: &str = "@position-try";
const NAME_PREFIX: &str = "--";
const SELF_ALIGNMENTS: [&str; 3] = ["align-self", "justify-self", "place-self"];
const SIDES: [&str; 4] = ["top", "right", "bottom", "left"];
const ANCHORS: [&str; 2] = ["position-anchor", "position-area"];

// The properties that change where an element is and how large, and nothing it shows
fn is_placing(property: &str) -> bool {
    let is_size = ["width", "height", "inline-size", "block-size"]
        .iter()
        .any(|size| property.strip_suffix(size).is_some_and(is_limit));
    let is_spacing = property.starts_with("margin") && property != "margin-trim";
    is_size
        || is_spacing
        || property.starts_with("inset")
        || SIDES.contains(&property)
        || SELF_ALIGNMENTS.contains(&property)
        || ANCHORS.contains(&property)
}

fn is_limit(prefix: &str) -> bool {
    matches!(prefix, "" | "min-" | "max-")
}

/// The name and the declarations of a `@position-try` rule, and why any was left out.
pub(crate) fn read_position_try(
    name: &str,
    body: &str,
) -> Result<(String, Vec<Declaration>, Vec<String>), String> {
    let name = js_trim(name);
    let is_named = name.len() > NAME_PREFIX.len() && name.starts_with(NAME_PREFIX);
    if !is_named {
        return Err("it needs a name that starts with two dashes, such as --below".to_owned());
    }

    let (kept, refused): (Vec<_>, Vec<_>) = parse_declarations(body)
        .into_iter()
        .partition(|found| is_placing(&found.property) && !found.is_important);
    let reasons = refused
        .into_iter()
        .map(|found| {
            let reason = if found.is_important {
                "cannot be !important here"
            } else {
                "is not a place, a size, a margin or an alignment"
            };
            format!("{} {reason}", found.property)
        })
        .collect();
    Ok((name.to_owned(), kept, reasons))
}
