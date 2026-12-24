//! The declarations that make an element a query container.

use crate::javascript::number::js_trim;
use crate::javascript::object::WireValue;
use crate::values::keys::engine;
use crate::values::translate::single;
use crate::values::translate::CONTAINER_NAME_MAX;
use crate::values::translate::CONTAINER_TYPES;
use crate::values::value::split_value;
use crate::values::Translation;

const SCROLL_STATE: &str = "scroll-state";

/// `container-type`: `normal` is no container; a size and `scroll-state` may stand together.
pub(crate) fn container_type(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let words = split_value(&lower);
    let is_known = words
        .iter()
        .all(|word| CONTAINER_TYPES.contains(&word.as_str()));
    let is_alone = words.len() == 1;
    let is_pair =
        words.len() == 2 && words.iter().filter(|word| *word == SCROLL_STATE).count() == 1;
    let is_normal = words.iter().any(|word| word == "normal");
    let is_readable = is_known && (is_alone || (is_pair && !is_normal));
    if !is_readable {
        return Err(format!(
            "\"{value}\" is not supported (supported: {})",
            CONTAINER_TYPES.join(", ")
        ));
    }

    single(
        engine::CONTAINER_TYPE,
        if is_normal {
            WireValue::Null
        } else {
            WireValue::Text(words.join(" "))
        },
    )
}

fn is_container_name(name: &str) -> bool {
    let unsigned = name.strip_prefix('-').unwrap_or(name);
    let mut chars = unsigned.chars();
    let is_first = chars
        .next()
        .is_some_and(|first| first.is_ascii_alphabetic() || first == '_');
    is_first
        && chars.all(|character| {
            character.is_ascii_alphanumeric() || character == '_' || character == '-'
        })
}

/// `container-name`: one to four names, or `none`.
pub(crate) fn container_name(value: &str) -> Translation {
    let names = split_value(&js_trim(value).to_lowercase());
    let is_none = names.len() == 1 && names.first().is_some_and(|name| name == "none");
    let is_valid = (1..=CONTAINER_NAME_MAX).contains(&names.len())
        && names.iter().all(|name| is_container_name(name));
    if !is_valid {
        return Err(format!(
            "\"{value}\" is not one to {CONTAINER_NAME_MAX} container names, or \"none\""
        ));
    }

    single(
        engine::CONTAINER_NAME,
        if is_none {
            WireValue::Null
        } else {
            WireValue::Text(names.join(" "))
        },
    )
}

/// `container`: `<name> / <type>`.
pub(crate) fn container(value: &str) -> Translation {
    let mut pieces = value.split('/');
    let name = pieces.next().unwrap_or("");
    let kind = pieces.next();
    let is_shape = pieces.next().is_none();
    let named = container_name(name);
    let typed = container_type(kind.unwrap_or("normal"));
    match (is_shape, named, typed) {
        (true, Ok(mut named), Ok(typed)) => {
            named.assign(&typed);
            Ok(named)
        }
        _ => Err(format!(
            "\"{value}\" is not \"<name> / <type>\" (a name, then \"size\" or \"inline-size\")"
        )),
    }
}
